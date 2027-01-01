"""Service for generating, sanitizing, and validating adaptive questionnaire schemas.

Enforces Gemini structured outputs via `responseSchema`, inspects `finishReason`,
retries malformed/truncated/schema-invalid output up to two additional times,
and returns user-friendly error messages without fabricating results.
"""

from __future__ import annotations

import json
import logging
import re
import time
from typing import Any

import httpx
from pydantic import ValidationError

from app.core.config import Settings
from app.prompts.questionnaire_generation import (
    QUESTIONNAIRE_SYSTEM_INSTRUCTION,
    build_questionnaire_prompt,
)
from app.schemas.questionnaire import (
    QuestionOption,
    QuestionnaireQuestionSchema,
    QuestionnaireSchemaOutput,
    VISUAL_STYLE_DEFAULTS,
)
from app.services.gemini_service import GeminiServiceError, extract_candidate_text

logger = logging.getLogger(__name__)

_VISUAL_STYLE_LABELS: dict[str, tuple[str, str]] = {
    "minimalist": ("Minimalist", "Clean whitespace, crisp typography, restrained accents"),
    "luxury": ("Luxury", "Refined serif/contrast styling, spacious editorial layout"),
    "corporate": ("Corporate", "Structured, trustworthy, enterprise-ready presentation"),
    "creative": ("Creative", "Bold compositions, expressive visuals, distinctive personality"),
    "dark": ("Dark", "High-contrast dark surfaces with focused accent lighting"),
    "elegant": ("Elegant", "Balanced proportions, subtle borders, timeless polish"),
}

QUESTIONNAIRE_RESPONSE_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "title": {"type": "STRING"},
        "description": {"type": "STRING"},
        "questions": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "id": {"type": "STRING"},
                    "label": {"type": "STRING"},
                    "description": {"type": "STRING"},
                    "input_type": {
                        "type": "STRING",
                        "enum": [
                            "dropdown",
                            "multi_select",
                            "checkbox",
                            "radio",
                            "text",
                            "textarea",
                            "number",
                            "budget",
                            "date",
                            "color",
                            "visual_preference",
                            "reference_url",
                            "comments",
                        ],
                    },
                    "priority": {
                        "type": "STRING",
                        "enum": ["critical", "high", "medium", "low"],
                    },
                    "validation_rules": {
                        "type": "OBJECT",
                        "properties": {
                            "required": {"type": "BOOLEAN"},
                            "min_length": {"type": "INTEGER", "nullable": True},
                            "max_length": {"type": "INTEGER", "nullable": True},
                        },
                    },
                    "options": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "value": {"type": "STRING"},
                                "label": {"type": "STRING"},
                                "description": {"type": "STRING", "nullable": True},
                            },
                            "required": ["value", "label"],
                        },
                    },
                    "allow_custom_input": {"type": "BOOLEAN"},
                },
                "required": ["id", "label", "input_type", "priority"],
            },
        },
    },
    "required": ["title", "description", "questions"],
}


def sanitize_questionnaire_schema(schema: QuestionnaireSchemaOutput) -> QuestionnaireSchemaOutput:
    """Ensure unique IDs, valid forward-only conditional references, and standard visual options."""
    seen_ids: set[str] = set()
    cleaned_questions: list[QuestionnaireQuestionSchema] = []

    for idx, q in enumerate(schema.questions, start=1):
        qid = q.id.strip() or f"q{idx}"
        if qid in seen_ids:
            qid = f"{qid}-{idx}"

        cond = q.conditional_visibility
        if cond is not None and cond.depends_on_question_id not in seen_ids:
            cond = None

        options = q.options
        if q.input_type == "visual_preference":
            existing_vals = {o.value.lower() for o in options}
            if not set(VISUAL_STYLE_DEFAULTS).issubset(existing_vals):
                options = [
                    QuestionOption(
                        value=key,
                        label=_VISUAL_STYLE_LABELS[key][0],
                        description=_VISUAL_STYLE_LABELS[key][1],
                    )
                    for key in VISUAL_STYLE_DEFAULTS
                ]

        seen_ids.add(qid)
        cleaned_questions.append(
            q.model_copy(
                update={
                    "id": qid,
                    "options": options,
                    "conditional_visibility": cond,
                }
            )
        )

    return schema.model_copy(update={"questions": cleaned_questions})


def parse_raw_questionnaire_json(raw_text: str) -> QuestionnaireSchemaOutput:
    """Strictly parse and sanitize Gemini questionnaire JSON."""
    stripped = raw_text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", stripped, re.DOTALL)
    json_text = fence.group(1).strip() if fence else stripped

    try:
        parsed: Any = json.loads(json_text)
    except json.JSONDecodeError as exc:
        logger.warning("Gemini questionnaire JSON decode failed: %s", exc.msg)
        raise GeminiServiceError(
            502,
            "BriefReady could not structure the generated questionnaire. Please retry.",
            retryable=True,
        ) from exc

    if not isinstance(parsed, dict):
        raise GeminiServiceError(
            502,
            "BriefReady received an unexpected questionnaire format. Please retry.",
            retryable=True,
        )

    # Normalize plain string options into QuestionOption objects when Gemini omits object wrappers
    if isinstance(parsed.get("questions"), list):
        for q in parsed["questions"]:
            if isinstance(q, dict) and isinstance(q.get("options"), list):
                normalized_opts = []
                for opt in q["options"]:
                    if isinstance(opt, str):
                        val = opt.strip()
                        if val:
                            normalized_opts.append(
                                {
                                    "value": val.lower().replace(" ", "_"),
                                    "label": val.replace("_", " ").title(),
                                }
                            )
                    elif isinstance(opt, dict):
                        normalized_opts.append(opt)
                q["options"] = normalized_opts

    try:
        schema = QuestionnaireSchemaOutput.model_validate(parsed)
    except ValidationError as exc:
        logger.warning("Gemini questionnaire schema validation failed (%s issue(s))", exc.error_count())
        raise GeminiServiceError(
            502,
            "The generated questionnaire did not match the expected schema. Please retry.",
            retryable=True,
        ) from exc

    return sanitize_questionnaire_schema(schema)


def generate_questionnaire_with_gemini(
    settings: Settings,
    *,
    project_title: str,
    project_category: str = "",
    unresolved_requirements: list[str],
    include_visual_preferences: bool = True,
    original_message: str = "",
    confirmed_requirements: list[str] | None = None,
    contradictions: list[str] | None = None,
) -> QuestionnaireSchemaOutput:
    """Call real Gemini API with structured output and bounded retries."""
    api_key = settings.gemini_api_key.strip()
    if not api_key:
        raise GeminiServiceError(
            503,
            "Google Gemini is not configured on the backend. Set GEMINI_API_KEY in backend/.env.",
        )

    model = settings.gemini_model.strip() or "gemini-3.5-flash-lite"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    request_body = {
        "system_instruction": {"parts": [{"text": QUESTIONNAIRE_SYSTEM_INSTRUCTION}]},
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": build_questionnaire_prompt(
                            project_title=project_title,
                            project_category=project_category,
                            unresolved_requirements=unresolved_requirements,
                            include_visual_preferences=include_visual_preferences,
                            original_message=original_message,
                            confirmed_requirements=confirmed_requirements,
                            contradictions=contradictions,
                        )
                    }
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 8192,
            "responseMimeType": "application/json",
            "responseSchema": QUESTIONNAIRE_RESPONSE_SCHEMA,
        },
    }

    last_error: GeminiServiceError | None = None
    for attempt in range(3):
        try:
            with httpx.Client(timeout=45.0) as client:
                response = client.post(
                    url,
                    params={"key": api_key},
                    headers={"Content-Type": "application/json"},
                    json=request_body,
                )
        except httpx.TimeoutException as exc:
            last_error = GeminiServiceError(
                504,
                "Questionnaire generation timed out. Please retry.",
                retryable=True,
            )
            if attempt < 2:
                logger.warning("Gemini questionnaire timeout on attempt %d; retrying", attempt + 1)
                time.sleep(0.8 * (attempt + 1))
                continue
            raise last_error from exc
        except httpx.HTTPError as exc:
            raise GeminiServiceError(
                502,
                "Unable to reach the Google Gemini API right now. Please retry.",
            ) from exc

        if response.status_code == 429:
            raise GeminiServiceError(
                429,
                "AI rate limit reached. Please wait a moment and retry.",
            )
        if response.status_code == 503:
            last_error = GeminiServiceError(
                503,
                "The AI service is temporarily busy. Please retry in a few seconds.",
                retryable=True,
            )
            if attempt < 2:
                logger.warning("Gemini questionnaire HTTP 503 on attempt %d; retrying", attempt + 1)
                time.sleep(0.8 * (attempt + 1))
                continue
            raise last_error
        if response.status_code >= 400:
            raise GeminiServiceError(
                502,
                f"Gemini API returned status {response.status_code}. Please verify backend configuration.",
            )

        try:
            envelope = response.json()
            raw_text = extract_candidate_text(envelope, context="questionnaire")
            return parse_raw_questionnaire_json(raw_text)
        except ValueError as exc:
            last_error = GeminiServiceError(
                502,
                "The AI service returned an unreadable questionnaire envelope. Please retry.",
                retryable=True,
            )
            if attempt < 2:
                logger.warning("Gemini questionnaire envelope decode failed on attempt %d; retrying", attempt + 1)
                time.sleep(0.5 * (attempt + 1))
                continue
            raise last_error from exc
        except GeminiServiceError as exc:
            last_error = exc
            if exc.retryable and attempt < 2:
                logger.warning("Gemini questionnaire attempt %d failed (%s); retrying", attempt + 1, exc.detail)
                time.sleep(0.5 * (attempt + 1))
                continue
            raise

    assert last_error is not None
    raise last_error
