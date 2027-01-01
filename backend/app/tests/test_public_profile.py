"""Tests for Phase 5 public developer profile (/p/:username) and client enquiry portal."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.rate_limit import public_enquiry_limiter
from app.main import app


def _configured_settings() -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
    )


def test_public_portal_profile_returns_only_public_fields(monkeypatch) -> None:
    def fake_rest(settings, method, path, **kwargs):
        assert path == "profiles"
        assert kwargs["params"]["is_public"] == "eq.true"
        return [
            {
                "handle": "alex-dev",
                "display_name": "Alex Morgan",
                "headline": "Full-Stack Developer",
                "bio": "Building clean SaaS apps.",
                "avatar_url": "",
                "specialties": ["React", "FastAPI"],
                "services": ["MVP builds"],
                "portfolio_url": "https://alex.example.com",
                "social_links": [{"label": "GitHub", "url": "https://github.com/alex"}],
                "contact_methods": [{"type": "email", "label": "Email", "value": "alex@example.com"}],
                "user_id": "should-not-leak",
            }
        ]

    monkeypatch.setattr("app.api.routes.public_intake.rest_request", fake_rest)
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        resp = client.get("/api/public/p/alex-dev")
        assert resp.status_code == 200
        body = resp.json()
        assert body["handle"] == "alex-dev"
        assert "user_id" not in body
    finally:
        app.dependency_overrides.clear()


def test_public_portal_private_profile_returns_404(monkeypatch) -> None:
    monkeypatch.setattr("app.api.routes.public_intake.rest_request", lambda *a, **k: [])
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        resp = client.get("/api/public/p/private-dev")
        assert resp.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_public_enquiry_saves_without_registration(monkeypatch) -> None:
    public_enquiry_limiter.reset()
    captured: dict[str, Any] = {}

    def fake_rest(settings, method, path, **kwargs):
        assert path == "rpc/submit_public_enquiry"
        captured.update(kwargs["json_body"])
        return "enq-101"

    monkeypatch.setattr("app.api.routes.public_intake.rest_request", fake_rest)
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        resp = client.post(
            "/api/public/p/alex-dev/enquiries",
            json={
                "client_name": "Jordan Lee",
                "client_email": "jordan@company.com",
                "project_title": "Booking Platform",
                "project_description": "We need a booking platform for our studio with reminders.",
                "budget_range": "$6,000",
                "timeline": "6 weeks",
                "reference_urls": ["https://example.com"],
            },
        )
        assert resp.status_code == 201
        assert resp.json()["enquiry_id"] == "enq-101"
        assert captured["p_handle"] == "alex-dev"
        assert "Budget range" in captured["p_original_message"]
    finally:
        app.dependency_overrides.clear()
        public_enquiry_limiter.reset()


def test_public_enquiry_rejects_honeypot_spam() -> None:
    public_enquiry_limiter.reset()
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        resp = client.post(
            "/api/public/p/alex-dev/enquiries",
            json={
                "client_name": "Spam Bot",
                "client_email": "bot@spam.example",
                "project_title": "Spam Project",
                "project_description": "This is an automated spam message sent via honeypot.",
                "website": "http://spam.example",
            },
        )
        assert resp.status_code == 400
    finally:
        app.dependency_overrides.clear()


def test_public_enquiry_enforces_rate_limit(monkeypatch) -> None:
    public_enquiry_limiter.reset()
    monkeypatch.setattr("app.api.routes.public_intake.rest_request", lambda *a, **k: "enq-1")
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    payload = {
        "client_name": "Jordan Lee",
        "client_email": "jordan@company.com",
        "project_title": "Rate Limit Test",
        "project_description": "Testing sliding window rate limiting for public enquiries.",
    }
    try:
        for _ in range(5):
            assert client.post("/api/public/p/alex-dev/enquiries", json=payload).status_code == 201
        blocked = client.post("/api/public/p/alex-dev/enquiries", json=payload)
        assert blocked.status_code == 429
    finally:
        app.dependency_overrides.clear()
        public_enquiry_limiter.reset()
