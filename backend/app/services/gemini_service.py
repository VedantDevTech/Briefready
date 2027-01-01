"""Google Gemini REST API client for structured requirement extraction.

Enforces Gemini structured outputs via `responseSchema` (OpenAPI subset),
validates `finishReason`, retries malformed/truncated/schema-invalid output
up to two additional times, and fails closed with user-friendly messages.
Never returns fake or simulated AI results.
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
from app.prompts.requirement_analysis import SYSTEM_INSTRUCTION, build_user_prompt
from app.schemas.analysis import RawGeminiAnalysis

logger = logging.getLogger(__name__)

_SEVERITY_ENUM = ["critical", "high", "medium", "low"]
_INPUT_TYPE_ENUM = [
    "text",
    "textarea",
    "number",
    "budget",
    "date",
    "radio",
    "checkbox",
    "dropdown",
    "color",
    "visual_preference",
    "reference_url",
]

ANALYSIS_RESPONSE_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "detected_language": {"type": "STRING"},
        "project_objective": {"type": "STRING"},
        "project_category": {"type": "STRING"},
        "confirmed_requirements": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "category": {"type": "STRING"},
                    "statement": {"type": "STRING"},
                    "evidence_quotes": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "critical_blocker": {"type": "BOOLEAN"},
                },
                "required": ["category", "statement", "evidence_quotes", "critical_blocker"],
            },
        },
        "unclear_requirements": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "category": {"type": "STRING"},
                    "statement": {"type": "STRING"},
                    "evidence_quotes": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "critical_blocker": {"type": "BOOLEAN"},
                },
                "required": ["category", "statement", "evidence_quotes", "critical_blocker"],
            },
        },
        "missing_requirements": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "category": {"type": "STRING"},
                    "statement": {"type": "STRING"},
                    "evidence_quotes": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "critical_blocker": {"type": "BOOLEAN"},
                },
                "required": ["category", "statement", "evidence_quotes", "critical_blocker"],
            },
        },
        "contradictions": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "summary": {"type": "STRING"},
                    "severity": {"type": "STRING", "enum": _SEVERITY_ENUM},
                    "evidence_a": {"type": "STRING"},
                    "evidence_b": {"type": "STRING"},
                    "resolution_question": {"type": "STRING"},
                },
                "required": ["summary", "severity", "evidence_a", "evidence_b", "resolution_question"],
            },
        },
        "feasibility_warnings": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "category": {"type": "STRING"},
                    "severity": {"type": "STRING", "enum": _SEVERITY_ENUM},
                    "warning": {"type": "STRING"},
                    "evidence_quote": {"type": "STRING", "nullable": True},
                    "recommendation": {"type": "STRING"},
                },
                "required": ["category", "severity", "warning", "recommendation"],
            },
        },
        "clarification_questions": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "category": {"type": "STRING"},
                    "question": {"type": "STRING"},
                    "rationale": {"type": "STRING"},
                    "suggested_input_type": {"type": "STRING", "enum": _INPUT_TYPE_ENUM},
                    "is_critical_blocker": {"type": "BOOLEAN"},
                },
                "required": ["category", "question", "rationale", "suggested_input_type", "is_critical_blocker"],
            },
        },
        "confirmed_deliverables": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "statement": {"type": "STRING"},
                    "evidence_quotes": {"type": "ARRAY", "items": {"type": "STRING"}},
                },
                "required": ["statement", "evidence_quotes"],
            },
        },
        "proposed_acceptance_criteria": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "statement": {"type": "STRING"},
                    "linked_deliverable_index": {"type": "INTEGER", "nullable": True},
                },
                "required": ["statement"],
            },
        },
    },
    "required": [
        "detected_language",
        "project_objective",
        "project_category",
        "confirmed_requirements",
        "unclear_requirements",
        "missing_requirements",
        "contradictions",
        "feasibility_warnings",
        "clarification_questions",
        "confirmed_deliverables",
        "proposed_acceptance_criteria",
    ],
}

_BLOCKED_FINISH_REASONS = {"SAFETY", "RECITATION", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"}


class GeminiServiceError(Exception):
    """Raised on configuration, upstream API, or malformed-response errors."""

    def __init__(self, status_code: int, detail: str, *, retryable: bool = False) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
        self.retryable = retryable


def _extract_json_text(raw_text: str) -> str:
    """Strip optional markdown code fences if a model wraps JSON output."""
    stripped = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", stripped, re.DOTALL)
    if fence_match:
        return fence_match.group(1).strip()
    return stripped


def extract_candidate_text(envelope: Any, *, context: str = "analysis") -> str:
    """Validate the Gemini response envelope and finishReason before extracting text."""
    if not isinstance(envelope, dict):
        raise GeminiServiceError(
            502,
            f"The AI service returned an unexpected response while running {context}. Please retry.",
            retryable=True,
        )

    candidates = envelope.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        raise GeminiServiceError(
            502,
            f"The AI service returned an empty {context} response. Your request is preserved — please retry.",
            retryable=True,
        )

    first = candidates[0]
    if not isinstance(first, dict):
        raise GeminiServiceError(
            502,
            f"The AI service returned an unreadable {context} response. Please retry.",
            retryable=True,
        )

    finish_reason = str(first.get("finishReason") or "STOP").upper()
    if finish_reason == "MAX_TOKENS":
        raise GeminiServiceError(
            502,
            f"The AI {context} response was cut off before finishing. Your request is preserved — please retry.",
            retryable=True,
        )
    if finish_reason in _BLOCKED_FINISH_REASONS:
        raise GeminiServiceError(
            422,
            "The AI model declined to process this request under content safety rules. Try rephrasing the message.",
            retryable=False,
        )

    parts = ((first.get("content") or {}).get("parts")) if isinstance(first.get("content"), dict) else None
    if not isinstance(parts, list) or not parts:
        raise GeminiServiceError(
            502,
            f"The AI service returned no content for this {context}. Your request is preserved — please retry.",
            retryable=True,
        )

    combined = "".join(str(p.get("text") or "") for p in parts if isinstance(p, dict)).strip()
    if not combined:
        raise GeminiServiceError(
            502,
            f"The AI service returned an empty {context} response. Your request is preserved — please retry.",
            retryable=True,
        )
    return combined


def parse_raw_gemini_payload(raw_text: str) -> RawGeminiAnalysis:
    """Strictly parse and Pydantic-validate Gemini JSON text."""
    json_text = _extract_json_text(raw_text)
    try:
        parsed: Any = json.loads(json_text)
    except json.JSONDecodeError as exc:
        logger.warning("Gemini analysis JSON decode failed: %s", exc.msg)
        raise GeminiServiceError(
            502,
            "BriefReady could not structure the AI response. Your original request is preserved — please retry.",
            retryable=True,
        ) from exc

    if not isinstance(parsed, dict):
        raise GeminiServiceError(
            502,
            "BriefReady received an unexpected AI response format. Your original request is preserved — please retry.",
            retryable=True,
        )

    try:
        return RawGeminiAnalysis.model_validate(parsed)
    except ValidationError as exc:
        logger.warning("Gemini analysis schema validation failed (%s issue(s))", exc.error_count())
        raise GeminiServiceError(
            502,
            "The AI response did not match the required requirement schema. Your original request is preserved — please retry.",
            retryable=True,
        ) from exc


def analyse_with_gemini(settings: Settings, original_message: str) -> RawGeminiAnalysis:
    """Send an untrusted client request to Gemini with structured outputs and bounded retries."""
    api_key = settings.gemini_api_key.strip()
    if not api_key:
        raise GeminiServiceError(
            503,
            "Google Gemini is not configured on the backend. Set GEMINI_API_KEY in backend/.env.",
        )

    model = settings.gemini_model.strip() or "gemini-3.5-flash-lite"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    request_body = {
        "system_instruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "contents": [
            {
                "role": "user",
                "parts": [{"text": build_user_prompt(original_message)}],
            }
        ],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 8192,
            "responseMimeType": "application/json",
            "responseSchema": ANALYSIS_RESPONSE_SCHEMA,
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
                "The AI analysis request timed out. Your original request is preserved — please retry.",
                retryable=True,
            )
            if attempt < 2:
                logger.warning("Gemini analysis timeout on attempt %d; retrying", attempt + 1)
                time.sleep(0.8 * (attempt + 1))
                continue
            raise last_error from exc
        except httpx.HTTPError as exc:
            raise GeminiServiceError(
                502,
                "Unable to reach the Google Gemini API right now. Please check your connection and retry.",
            ) from exc

        if response.status_code == 429:
            raise GeminiServiceError(
                429,
                "AI analysis rate limit reached. Please wait a moment and retry.",
            )
        if response.status_code == 503:
            last_error = GeminiServiceError(
                503,
                "The AI service is temporarily busy. Please retry in a few seconds.",
                retryable=True,
            )
            if attempt < 2:
                logger.warning("Gemini analysis HTTP 503 on attempt %d; retrying", attempt + 1)
                time.sleep(0.8 * (attempt + 1))
                continue
            raise last_error
        if response.status_code >= 400:
            raise GeminiServiceError(
                502,
                f"Gemini API returned error status {response.status_code}. Please verify GEMINI_API_KEY and model settings.",
            )

        try:
            envelope = response.json()
            candidate_text = extract_candidate_text(envelope, context="analysis")
            return parse_raw_gemini_payload(candidate_text)
        except ValueError as exc:
            last_error = GeminiServiceError(
                502,
                "The AI service returned an unreadable response envelope. Please retry.",
                retryable=True,
            )
            if attempt < 2:
                logger.warning("Gemini envelope JSON decode failed on attempt %d; retrying", attempt + 1)
                time.sleep(0.5 * (attempt + 1))
                continue
            raise last_error from exc
        except GeminiServiceError as exc:
            last_error = exc
            if exc.retryable and attempt < 2:
                logger.warning("Gemini analysis attempt %d failed (%s); retrying", attempt + 1, exc.detail)
                time.sleep(0.5 * (attempt + 1))
                continue
            raise

    assert last_error is not None
    raise last_error
