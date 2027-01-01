"""Google Gemini REST API client for structured requirement extraction.

Never returns fake or simulated responses. Fails closed with clear HTTP status
errors when GEMINI_API_KEY is missing, upstream fails, or output is malformed.
"""

from __future__ import annotations

import json
import re
import time
from typing import Any

import httpx
from pydantic import ValidationError

from app.core.config import Settings
from app.prompts.requirement_analysis import SYSTEM_INSTRUCTION, build_user_prompt
from app.schemas.analysis import RawGeminiAnalysis


class GeminiServiceError(Exception):
    """Raised on configuration, upstream API, or malformed-response errors."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _extract_json_text(raw_text: str) -> str:
    """Strip optional markdown code fences if a model wraps JSON output."""
    stripped = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", stripped, re.DOTALL)
    if fence_match:
        return fence_match.group(1).strip()
    return stripped


def parse_raw_gemini_payload(raw_text: str) -> RawGeminiAnalysis:
    """Strictly parse and Pydantic-validate Gemini JSON text."""
    json_text = _extract_json_text(raw_text)
    try:
        parsed: Any = json.loads(json_text)
    except json.JSONDecodeError as exc:
        raise GeminiServiceError(
            502,
            f"AI model returned malformed JSON that could not be parsed: {exc.msg}. Please retry.",
        ) from exc

    if not isinstance(parsed, dict):
        raise GeminiServiceError(
            502,
            "AI model returned an unexpected non-object JSON payload. Please retry.",
        )

    try:
        return RawGeminiAnalysis.model_validate(parsed)
    except ValidationError as exc:
        raise GeminiServiceError(
            502,
            f"AI model response failed schema validation ({exc.error_count()} issue(s)). Please retry.",
        ) from exc


def analyse_with_gemini(settings: Settings, original_message: str) -> RawGeminiAnalysis:
    """Send an untrusted client request to Gemini and return a validated RawGeminiAnalysis."""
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
            raise GeminiServiceError(
                504,
                "AI analysis request timed out while waiting for Gemini. Please retry.",
            ) from exc
        except httpx.HTTPError as exc:
            raise GeminiServiceError(
                502,
                f"Network error contacting Google Gemini API: {exc}",
            ) from exc

        if response.status_code == 503 and attempt < 2:
            time.sleep(1.0 * (attempt + 1))
            continue
        break

    assert response is not None

    if response.status_code == 429:
        raise GeminiServiceError(
            429,
            "Gemini API rate limit reached. Wait a moment and retry.",
        )
    if response.status_code == 503:
        raise GeminiServiceError(
            503,
            "Gemini model is temporarily overloaded. Please retry in a few seconds.",
        )
    if response.status_code >= 400:
        raise GeminiServiceError(
            502,
            f"Gemini API returned error status {response.status_code}. Please verify GEMINI_API_KEY and model settings.",
        )

    try:
        envelope = response.json()
        candidate_text = envelope["candidates"][0]["content"]["parts"][0]["text"]
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise GeminiServiceError(
            502,
            "Gemini API response did not contain the expected content payload. Please retry.",
        ) from exc

    if not isinstance(candidate_text, str) or not candidate_text.strip():
        raise GeminiServiceError(
            502,
            "Gemini API returned an empty analysis response. Please retry.",
        )

    return parse_raw_gemini_payload(candidate_text)
