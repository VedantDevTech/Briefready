"""Regression tests for HMAC-signed client-initiated AI intake, anti-tampering, and deduplication."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.rate_limit import public_ai_limiter, public_enquiry_limiter
from app.core.security import sign_intake_bundle
from app.main import app
from app.schemas.analysis import RawGeminiAnalysis
from app.schemas.questionnaire import QuestionnaireQuestionSchema, QuestionnaireSchemaOutput


def _settings(gemini_key: str = "test-key") -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
        supabase_service_role_key="test-service-role-secret",
        intake_signing_secret="test-hmac-signing-secret",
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
            r = client.post("/api/public/p/alex-dev/analyse-and-generate", json=payload)
            assert r.status_code == 200
            assert "intake_signature" in r.json()
        assert client.post("/api/public/p/alex-dev/analyse-and-generate", json=payload).status_code == 429
    finally:
        app.dependency_overrides.clear()
        public_ai_limiter.reset()


def test_tampered_intake_payload_rejected_with_403(monkeypatch) -> None:
    public_enquiry_limiter.reset()
    s = _settings()
    app.dependency_overrides[get_settings] = lambda: s
    client = TestClient(app)

    questions = [
        {
            "id": "q1",
            "label": "Budget range?",
            "description": "",
            "input_type": "budget",
            "validation_rules": {"required": False, "min_length": None, "max_length": None, "min_value": None, "max_value": None, "pattern": None},
            "priority": "medium",
            "options": [],
            "conditional_visibility": None,
            "linked_finding_id": None,
            "allow_custom_input": False,
        }
    ]
    findings = [{"category": "Budget", "statement": "Budget missing", "status": "missing", "provenance": "ai_suggestion"}]
    sig = sign_intake_bundle(
        s,
        {
            "username": "alex-dev",
            "original_message": "We need online booking for our yoga studio.",
            "readiness_score": 42,
            "findings": findings,
            "questionnaire_title": "Studio Clarification",
            "questions": questions,
        },
    )

    try:
        # Attacker tampers with readiness_score from 42 -> 100!
        resp = client.post(
            "/api/public/p/alex-dev/complete-intake",
            json={
                "idempotency_key": "tamper-test-uuid-1234",
                "client_name": "Attacker",
                "client_email": "attacker@example.com",
                "project_title": "Studio App",
                "original_message": "We need online booking for our yoga studio.",
                "readiness_score": 100,
                "findings": findings,
                "questionnaire_title": "Studio Clarification",
                "questions": questions,
                "intake_signature": sig,
                "answers": {},
            },
        )
        assert resp.status_code == 403
        assert "integrity verification failed" in resp.json()["detail"].lower()
    finally:
        app.dependency_overrides.clear()
        public_enquiry_limiter.reset()


def test_signed_intake_commits_via_service_role_and_deduplicates_email(monkeypatch) -> None:
    public_enquiry_limiter.reset()
    s = _settings()
    captured_rpc: dict[str, Any] = {}
    call_count = {"n": 0}

    def fake_service_rest(settings, method, path, **kwargs):
        call_count["n"] += 1
        assert path == "rpc/complete_public_ai_intake"
        captured_rpc.update(kwargs["json_body"])
        return {
            "project_id": "proj-ai-1",
            "brief_id": "brief-ai-1",
            "duplicate": call_count["n"] > 1,
        }

    monkeypatch.setattr("app.api.routes.client_intake_ai.service_rest_request", fake_service_rest)
    app.dependency_overrides[get_settings] = lambda: s
    client = TestClient(app)

    questions = [
        {
            "id": "q1",
            "label": "Budget range?",
            "description": "",
            "input_type": "budget",
            "validation_rules": {"required": False, "min_length": None, "max_length": None, "min_value": None, "max_value": None, "pattern": None},
            "priority": "medium",
            "options": [],
            "conditional_visibility": None,
            "linked_finding_id": None,
            "allow_custom_input": False,
        },
        {
            "id": "q2",
            "label": "Launch date?",
            "description": "",
            "input_type": "date",
            "validation_rules": {"required": False, "min_length": None, "max_length": None, "min_value": None, "max_value": None, "pattern": None},
            "priority": "medium",
            "options": [],
            "conditional_visibility": None,
            "linked_finding_id": None,
            "allow_custom_input": False,
        },
    ]
    findings = [
        {"category": "Budget", "statement": "Budget missing", "status": "missing", "provenance": "ai_suggestion"},
        {"category": "Core", "statement": "Online booking", "status": "confirmed", "provenance": "client_message"},
    ]
    sig = sign_intake_bundle(
        s,
        {
            "username": "alex-dev",
            "original_message": "We need online booking for our yoga studio. Budget TBD.",
            "readiness_score": 42,
            "findings": findings,
            "questionnaire_title": "Studio Clarification",
            "questions": questions,
        },
    )

    body = {
        "idempotency_key": "intake-test-uuid-12345",
        "client_name": "Jordan Lee",
        "client_email": "jordan@example.com",
        "project_title": "Studio Booking App",
        "original_message": "We need online booking for our yoga studio. Budget TBD.",
        "readiness_score": 42,
        "findings": findings,
        "questionnaire_title": "Studio Clarification",
        "questions": questions,
        "intake_signature": sig,
        "answers": {"q1": "$4,500 USD"},
        "unanswered_question_ids": ["q2"],
    }

    try:
        r1 = client.post("/api/public/p/alex-dev/complete-intake", json=body)
        assert r1.status_code == 201
        assert r1.json()["email_delivery"]["status"] == "not_configured"
        assert "$4,500 USD" in captured_rpc["p_brief_content"]["budget"]
        assert captured_rpc["p_brief_content"]["deadline"] == "To be confirmed"

        # Duplicate replay -> skips sending email a second time!
        r2 = client.post("/api/public/p/alex-dev/complete-intake", json=body)
        assert r2.status_code == 201
        assert r2.json()["duplicate"] is True
        assert r2.json()["email_delivery"]["status"] == "skipped_duplicate"
    finally:
        app.dependency_overrides.clear()
        public_enquiry_limiter.reset()
