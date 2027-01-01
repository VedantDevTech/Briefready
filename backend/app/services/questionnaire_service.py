"""Service for generating, sanitizing, and validating adaptive questionnaire schemas."""

from __future__ import annotations

import json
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
from app.services.gemini_service import GeminiServiceError

_VISUAL_STYLE_LABELS: dict[str, tuple[str, str]] = {
    "minimalist": ("Minimalist", "Clean whitespace, crisp typography, restrained accents"),
    "luxury": ("Luxury", "Refined serif/contrast styling, spacious editorial layout"),
    "corporate": ("Corporate", "Structured, trustworthy, enterprise-ready presentation"),
    "creative": ("Creative", "Bold compositions, expressive visuals, distinctive personality"),
    "dark": ("Dark", "High-contrast dark surfaces with focused accent lighting"),
    "elegant": ("Elegant", "Balanced proportions, subtle borders, timeless polish"),
}


def sanitize_questionnaire_schema(schema: QuestionnaireSchemaOutput) -> QuestionnaireSchemaOutput:
    """Ensure unique IDs, valid forward-only conditional references, and standard visual options."""
    seen_ids: set[str] = set()
    cleaned_questions: list[QuestionnaireQuestionSchema] = []

    for idx, q in enumerate(schema.questions, start=1):
        qid = q.id.strip() or f"q{idx}"
        if qid in seen_ids:
            qid = f"{qid}-{idx}"

        # Ensure conditional_visibility only references an earlier question ID (no cycles / dangling refs)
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
        raise GeminiServiceError(
            502, f"AI model returned malformed questionnaire JSON: {exc.msg}. Please retry."
        ) from exc

    # Normalize plain string options into QuestionOption objects when Gemini omits object wrappers
    if isinstance(parsed, dict) and isinstance(parsed.get("questions"), list):
        for q in parsed["questions"]:
            if isinstance(q, dict) and isinstance(q.get("options"), list):
                normalized_opts = []
                for opt in q["options"]:
                    if isinstance(opt, str):
                        val = opt.strip()
                        if val:
                            normalized_opts.append({"value": val.lower().replace(" ", "_"), "label": val.replace("_", " ").title()})
                    elif isinstance(opt, dict):
                        normalized_opts.append(opt)
                q["options"] = normalized_opts

    try:
        schema = QuestionnaireSchemaOutput.model_validate(parsed)
    except ValidationError as exc:
        raise GeminiServiceError(
            502,
            f"Generated questionnaire failed schema validation ({exc.error_count()} issue(s)). Please retry.",
        ) from exc

    return sanitize_questionnaire_schema(schema)


def generate_questionnaire_with_gemini(
    settings: Settings,
    *,
    project_title: str,
    project_category: str,
    unresolved_requirements: list[str],
    include_visual_preferences: bool = True,
) -> QuestionnaireSchemaOutput:
    """Call real Gemini API to build a validated questionnaire schema. Fails closed when unconfigured."""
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
                        )
                    }
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }

    response: httpx.Response | None = None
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
            if attempt < 2:
                time.sleep(1.0 * (attempt + 1))
                continue
            raise GeminiServiceError(504, "Questionnaire generation timed out. Please retry.") from exc
        except httpx.HTTPError as exc:
            raise GeminiServiceError(502, f"Network error contacting Gemini API: {exc}") from exc

        if response.status_code == 503 and attempt < 2:
            time.sleep(1.0 * (attempt + 1))
            continue
        break

    assert response is not None

    if response.status_code == 429:
        raise GeminiServiceError(429, "Gemini API rate limit reached. Please retry shortly.")
    if response.status_code == 503:
        raise GeminiServiceError(503, "Gemini model is temporarily overloaded. Please retry in a few seconds.")
    if response.status_code >= 400:
        raise GeminiServiceError(
            502, f"Gemini API returned status {response.status_code}. Please verify backend configuration."
        )

    try:
        envelope = response.json()
        raw_text = envelope["candidates"][0]["content"]["parts"][0]["text"]
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise GeminiServiceError(502, "Gemini returned an unexpected response envelope.") from exc

    return parse_raw_questionnaire_json(raw_text)
