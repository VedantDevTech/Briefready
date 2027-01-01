"""Regression tests for Gemini structured outputs, finishReason checks, and retry recovery."""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.core.config import Settings
from app.services.gemini_service import (
    ANALYSIS_RESPONSE_SCHEMA,
    GeminiServiceError,
    analyse_with_gemini,
    extract_candidate_text,
)
from app.services.questionnaire_service import (
    QUESTIONNAIRE_RESPONSE_SCHEMA,
    generate_questionnaire_with_gemini,
)


def _valid_analysis_json() -> str:
    return json.dumps(
        {
            "detected_language": "English",
            "project_objective": "Restaurant website with online booking",
            "project_category": "Restaurant Website",
            "confirmed_requirements": [
                {
                    "category": "Core",
                    "statement": "Online booking",
                    "evidence_quotes": ["online booking"],
                    "critical_blocker": False,
                }
            ],
            "unclear_requirements": [],
            "missing_requirements": [],
            "contradictions": [],
            "feasibility_warnings": [],
            "clarification_questions": [],
            "confirmed_deliverables": [],
            "proposed_acceptance_criteria": [],
        }
    )


def _valid_questionnaire_json() -> str:
    return json.dumps(
        {
            "title": "Restaurant Website Questionnaire",
            "description": "Clarify booking and timeline.",
            "questions": [
                {
                    "id": "q1",
                    "label": "What is your budget?",
                    "input_type": "budget",
                    "priority": "critical",
                }
            ],
        }
    )


class _FakeResponse:
    def __init__(self, status_code: int, payload: dict[str, Any]) -> None:
        self.status_code = status_code
        self._payload = payload

    def json(self) -> dict[str, Any]:
        return self._payload


def _settings() -> Settings:
    return Settings(gemini_api_key="test-key", gemini_model="gemini-3.5-flash-lite")


def test_analyse_sends_response_schema_and_recovers_from_malformed_json(monkeypatch) -> None:
    captured_bodies: list[dict[str, Any]] = []
    responses = [
        _FakeResponse(
            200,
            {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": "{bad: json"}]}}]},
        ),
        _FakeResponse(
            200,
            {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": _valid_analysis_json()}]}}]},
        ),
    ]

    class _FakeClient:
        def __init__(self, *a, **kw) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a) -> None:
            pass

        def post(self, url, params=None, headers=None, json=None):
            captured_bodies.append(json)
            return responses.pop(0)

    monkeypatch.setattr(httpx, "Client", _FakeClient)
    monkeypatch.setattr("app.services.gemini_service.time.sleep", lambda *_: None)

    result = analyse_with_gemini(_settings(), "I need a modern website for my restaurant with online booking. Please complete it ASAP.")
    assert result.project_category == "Restaurant Website"
    assert len(captured_bodies) == 2
    assert captured_bodies[0]["generationConfig"]["responseSchema"] == ANALYSIS_RESPONSE_SCHEMA
    assert captured_bodies[0]["generationConfig"]["maxOutputTokens"] == 8192


def test_analyse_exhausts_retries_with_user_friendly_message(monkeypatch) -> None:
    class _FakeClient:
        def __init__(self, *a, **kw) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a) -> None:
            pass

        def post(self, *a, **kw):
            return _FakeResponse(
                200,
                {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": "{bad: json"}]}}]},
            )

    monkeypatch.setattr(httpx, "Client", _FakeClient)
    monkeypatch.setattr("app.services.gemini_service.time.sleep", lambda *_: None)

    with pytest.raises(GeminiServiceError) as exc_info:
        analyse_with_gemini(_settings(), "Build a site ASAP.")
    assert exc_info.value.status_code == 502
    assert "Expecting property name" not in exc_info.value.detail
    assert "preserved" in exc_info.value.detail.lower()


def test_extract_candidate_text_flags_max_tokens_and_safety() -> None:
    with pytest.raises(GeminiServiceError) as trunc_exc:
        extract_candidate_text(
            {"candidates": [{"finishReason": "MAX_TOKENS", "content": {"parts": [{"text": '{"a":'}]}}]}
        )
    assert trunc_exc.value.retryable is True
    assert "cut off" in trunc_exc.value.detail.lower()

    with pytest.raises(GeminiServiceError) as safety_exc:
        extract_candidate_text(
            {"candidates": [{"finishReason": "SAFETY", "content": {"parts": []}}]}
        )
    assert safety_exc.value.status_code == 422
    assert safety_exc.value.retryable is False


def test_questionnaire_sends_schema_and_recovers_from_truncated_output(monkeypatch) -> None:
    captured_bodies: list[dict[str, Any]] = []
    responses = [
        _FakeResponse(
            200,
            {"candidates": [{"finishReason": "MAX_TOKENS", "content": {"parts": [{"text": '{"title":'}]}}]},
        ),
        _FakeResponse(
            200,
            {"candidates": [{"finishReason": "STOP", "content": {"parts": [{"text": _valid_questionnaire_json()}]}}]},
        ),
    ]

    class _FakeClient:
        def __init__(self, *a, **kw) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a) -> None:
            pass

        def post(self, url, params=None, headers=None, json=None):
            captured_bodies.append(json)
            return responses.pop(0)

    monkeypatch.setattr(httpx, "Client", _FakeClient)
    monkeypatch.setattr("app.services.questionnaire_service.time.sleep", lambda *_: None)

    result = generate_questionnaire_with_gemini(
        _settings(),
        project_title="Restaurant Website",
        project_category="Restaurant",
        unresolved_requirements=["Budget missing"],
    )
    assert result.title == "Restaurant Website Questionnaire"
    assert len(captured_bodies) == 2
    assert captured_bodies[0]["generationConfig"]["responseSchema"] == QUESTIONNAIRE_RESPONSE_SCHEMA


def test_analyse_rate_limit_429_fails_fast(monkeypatch) -> None:
    calls = 0

    class _FakeClient:
        def __init__(self, *a, **kw) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a) -> None:
            pass

        def post(self, *a, **kw):
            nonlocal calls
            calls += 1
            return _FakeResponse(429, {"error": {"message": "Quota exceeded"}})

    monkeypatch.setattr(httpx, "Client", _FakeClient)
    with pytest.raises(GeminiServiceError) as exc_info:
        analyse_with_gemini(_settings(), "Need an app.")
    assert exc_info.value.status_code == 429
    assert calls == 1
