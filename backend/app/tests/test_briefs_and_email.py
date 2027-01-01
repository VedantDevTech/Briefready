"""Tests for Phase 6 briefs, ScopeLock, ScopeDiff, client approvals, and truthful email service."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.main import app
from app.schemas.briefs import EmailNotificationRequest
from app.services.email_service import send_email_notification
from app.services.scope_diff import compute_scope_diff


def _configured_settings() -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
        email_provider="resend",
        resend_api_key="",
    )


def _fake_user() -> AuthenticatedUser:
    return AuthenticatedUser(user_id="dev-1", email="dev@example.com", access_token="jwt-1")


def test_scopelock_rejects_editing_locked_approved_brief(monkeypatch) -> None:
    def fake_rest(settings, method, path, **kwargs):
        if path == "brief_versions" and method == "GET":
            return [{"id": "b-1", "is_locked": True, "status": "approved"}]
        return []

    monkeypatch.setattr("app.api.routes.briefs.rest_request", fake_rest)
    app.dependency_overrides[get_settings] = _configured_settings
    app.dependency_overrides[require_authenticated_user] = _fake_user
    client = TestClient(app)
    try:
        resp = client.put(
            "/api/projects/p-1/briefs/b-1",
            json={"summary": "Attempting to overwrite approved brief"},
        )
        assert resp.status_code == 409
        assert "scopelock" in resp.json()["detail"].lower()
    finally:
        app.dependency_overrides.clear()


def test_scopediff_detects_budget_deadline_features_and_deliverables_without_estimates() -> None:
    v1 = {
        "version_number": 1,
        "content": {
            "confirmed_scope": "Clinic booking website",
            "budget": "$5,000",
            "deadline": "2027-03-01",
            "features": ["Appointment booking", "Doctor profiles"],
            "design_preferences": "Minimalist",
            "responsibilities": "Client supplies copy",
            "unresolved_decisions": ["SMS reminders"],
        },
        "deliverables": [{"id": "d1", "title": "Responsive website"}],
        "acceptance_criteria": ["Booking form submits cleanly"],
    }
    v2 = {
        "version_number": 2,
        "content": {
            "confirmed_scope": "Clinic booking website + patient reminders",
            "budget": "$7,000",
            "deadline": "2027-03-20",
            "features": ["Appointment booking", "Doctor profiles", "WhatsApp reminders"],
            "design_preferences": "Minimalist",
            "responsibilities": "Client supplies copy",
            "unresolved_decisions": [],
        },
        "deliverables": [
            {"id": "d1", "title": "Responsive website"},
            {"id": "d2", "title": "Reminder scheduler"},
        ],
        "acceptance_criteria": ["Booking form submits cleanly", "Reminders trigger 24h before"],
    }

    diff = compute_scope_diff(v1, v2)
    assert diff.from_version == 1
    assert diff.to_version == 2
    sections = {c.section for c in diff.changes}
    assert "Budget" in sections
    assert "Timeline / Deadline" in sections
    assert "Features" in sections
    assert "Deliverables" in sections
    assert len(diff.impact_flags) >= 4
    assert "no automated cost or timeline estimates" in diff.disclaimer.lower()


def test_email_service_reports_not_configured_truthfully() -> None:
    settings = Settings(email_provider="resend", resend_api_key="")
    res = send_email_notification(
        settings,
        EmailNotificationRequest(
            recipient_email="client@example.com",
            template="questionnaire_invitation",
            subject="Please complete your questionnaire",
            body_text="Here is your clarification link.",
        ),
    )
    assert res.status == "not_configured"
    assert res.provider == "resend"


def test_email_service_handles_brevo_not_configured() -> None:
    settings = Settings(email_provider="brevo", brevo_api_key="")
    res = send_email_notification(
        settings,
        EmailNotificationRequest(
            recipient_email="dev@example.com",
            template="brief_approval",
            subject="Brief approved",
            body_text="Client approved v1.",
        ),
    )
    assert res.status == "not_configured"
    assert res.provider == "brevo"


def test_public_brief_rejects_short_invalid_token() -> None:
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        assert client.get("/api/public/briefs/short").status_code == 404
        assert client.post(
            "/api/public/briefs/short/decision",
            json={
                "approver_name": "Dr. Rao",
                "approver_email": "rao@example.com",
                "decision": "approved",
                "comments": "",
            },
        ).status_code == 404
    finally:
        app.dependency_overrides.clear()
