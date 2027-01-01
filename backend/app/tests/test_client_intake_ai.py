"""Regression tests for client-initiated AI questionnaire, idempotency, and auto brief sync."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.rate_limit import public_ai_limiter, public_enquiry_limiter
from app.main import app
from app.schemas.analysis import RawFinding, RawGeminiAnalysis
from app.schemas.questionnaire import QuestionnaireQuestionSchema, QuestionnaireSchemaOutput


def _settings(gemini_key: str = "test-key") -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
        gemini_api_key=gemini_key,
        email_provider="resend",
        resend_api_key="",
    )


def test_public_ai_intake_rejects_honeypot() -> None:
    public_ai_limiter.reset()
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    try:
        r = client.post(
            "/api/public/p/alex-dev/analyse-and-generate",
            json={
                "project_title": "Spam App",
                "project_description": "Automated spam payload trying to abuse Gemini.",
                "website": "https://spam.example",
            },
        )
        assert r.status_code == 400
    finally:
        app.dependency_overrides.clear()


def test_public_ai_intake_enforces_strict_rate_limit(monkeypatch) -> None:
    public_ai_limiter.reset()
    monkeypatch.setattr("app.api.routes.client_intake_ai.rest_request", lambda *a, **k: [{"handle": "alex-dev"}])
    monkeypatch.setattr(
        "app.api.routes.client_intake_ai.analyse_with_gemini",
        lambda s, m: RawGeminiAnalysis(project_objective="Clinic site", project_category="Web"),
    )
    monkeypatch.setattr(
        "app.api.routes.client_intake_ai.generate_questionnaire_with_gemini",
        lambda *a, **k: QuestionnaireSchemaOutput(
            title="Clinic Q",
            questions=[QuestionnaireQuestionSchema(id="q1", label="Budget?", input_type="budget")],
        ),
    )
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    payload = {
        "project_title": "Clinic Site",
        "project_description": "We need a simple dental clinic site with booking.",
    }
    try:
        for _ in range(3):
            assert client.post("/api/public/p/alex-dev/analyse-and-generate", json=payload).status_code == 200
        assert client.post("/api/public/p/alex-dev/analyse-and-generate", json=payload).status_code == 429
    finally:
        app.dependency_overrides.clear()
        public_ai_limiter.reset()


def test_public_ai_complete_intake_syncs_brief_with_idempotency_and_truthful_email(monkeypatch) -> None:
    public_enquiry_limiter.reset()
    captured_rpc: dict[str, Any] = {}

    def fake_rest(settings, method, path, **kwargs):
        assert path == "rpc/complete_public_ai_intake"
        captured_rpc.update(kwargs["json_body"])
        return {"project_id": "proj-ai-1", "brief_id": "brief-ai-1", "duplicate": False}

    monkeypatch.setattr("app.api.routes.client_intake_ai.rest_request", fake_rest)
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    try:
        resp = client.post(
            "/api/public/p/alex-dev/complete-intake",
            json={
                "idempotency_key": "intake-test-uuid-12345",
                "client_name": "Jordan Lee",
                "client_email": "jordan@example.com",
                "project_title": "Studio Booking App",
                "original_message": "We need online booking for our yoga studio. Budget TBD.",
                "readiness_score": 42,
                "findings": [
                    {"category": "Budget", "statement": "Budget missing", "status": "missing", "provenance": "ai_suggestion"},
                    {"category": "Core", "statement": "Online booking", "status": "confirmed", "provenance": "client_message"},
                ],
                "questionnaire_title": "Studio Clarification",
                "questions": [
                    {"id": "q1", "label": "Budget range?", "input_type": "budget", "validation_rules": {"required": False}},
                    {"id": "q2", "label": "Launch date?", "input_type": "date", "validation_rules": {"required": False}},
                ],
                "answers": {"q1": "$4,500 USD"},
                "unanswered_question_ids": ["q2"],
            },
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["project_id"] == "proj-ai-1"
        assert data["email_delivery"]["status"] == "not_configured"
        assert captured_rpc["p_idempotency_key"] == "intake-test-uuid-12345"
        assert "$4,500 USD" in captured_rpc["p_brief_content"]["budget"]
        assert captured_rpc["p_brief_content"]["deadline"] == "To be confirmed"
        assert any("Launch date?" in u for u in captured_rpc["p_brief_content"]["unresolved_decisions"])
    finally:
        app.dependency_overrides.clear()
        public_enquiry_limiter.reset()
