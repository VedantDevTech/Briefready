"""Regression tests for authenticated questionnaire auto-publish and token verification."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.main import app


def _user() -> AuthenticatedUser:
    return AuthenticatedUser(user_id="dev-1", email="dev@example.com", access_token="jwt-token")


def _settings() -> Settings:
    return Settings(supabase_url="https://example.supabase.co", supabase_anon_key="anon-key")


def test_draft_questionnaire_auto_publishes_and_verifies_token(monkeypatch) -> None:
    calls: list[tuple[str, str, Any]] = []

    def fake_rest(settings, method, path, *, bearer_token=None, params=None, json_body=None, prefer=None):
        calls.append((method, path, json_body))
        if method == "GET" and path == "questionnaires":
            return [{"id": "q-1", "project_id": "p-1", "owner_id": "dev-1", "status": "draft"}]
        if method == "PATCH" and path == "questionnaires":
            return [{"id": "q-1", "status": json_body["status"]}]
        if method == "POST" and path == "questionnaire_access_tokens":
            return [{"id": "tok-1"}]
        if method == "POST" and path == "rpc/get_questionnaire_by_token":
            return {"title": "Demo Form", "questions": []}
        return []

    monkeypatch.setattr("app.api.routes.tokens.rest_request", fake_rest)
    app.dependency_overrides[require_authenticated_user] = _user
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    try:
        r = client.post("/api/projects/p-1/questionnaires/q-1/tokens", json={"ttl_hours": 168, "max_uses": 1})
        assert r.status_code == 201
        assert len(r.json()["access_token"]) >= 24
        # Verify draft was published BEFORE token creation and RPC checked AFTER
        assert calls[1] == ("PATCH", "questionnaires", {"status": "active"})
        assert calls[2][1] == "questionnaire_access_tokens"
        assert calls[3][1] == "rpc/get_questionnaire_by_token"
    finally:
        app.dependency_overrides.clear()


def test_closed_questionnaire_rejected_with_409(monkeypatch) -> None:
    def fake_rest(settings, method, path, **kwargs):
        if method == "GET" and path == "questionnaires":
            return [{"id": "q-closed", "project_id": "p-1", "owner_id": "dev-1", "status": "closed"}]
        raise AssertionError(f"Unexpected call: {method} {path}")

    monkeypatch.setattr("app.api.routes.tokens.rest_request", fake_rest)
    app.dependency_overrides[require_authenticated_user] = _user
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    try:
        r = client.post("/api/projects/p-1/questionnaires/q-closed/tokens", json={"ttl_hours": 168, "max_uses": 1})
        assert r.status_code == 409
        assert "closed" in r.json()["detail"].lower()
    finally:
        app.dependency_overrides.clear()


def test_verification_failure_rolls_back_token_and_draft_status(monkeypatch) -> None:
    deleted_tokens: list[dict[str, str]] = []
    rolled_back: list[dict[str, Any]] = []

    def fake_rest(settings, method, path, *, bearer_token=None, params=None, json_body=None, prefer=None):
        if method == "GET" and path == "questionnaires":
            return [{"id": "q-1", "project_id": "p-1", "owner_id": "dev-1", "status": "draft"}]
        if method == "PATCH" and path == "questionnaires":
            if json_body and json_body.get("status") == "draft":
                rolled_back.append(json_body)
            return [{"id": "q-1", "status": json_body["status"]}]
        if method == "POST" and path == "questionnaire_access_tokens":
            return [{"id": "tok-bad"}]
        if method == "POST" and path == "rpc/get_questionnaire_by_token":
            return None
        if method == "DELETE" and path == "questionnaire_access_tokens":
            deleted_tokens.append(params or {})
            return []
        return []

    monkeypatch.setattr("app.api.routes.tokens.rest_request", fake_rest)
    app.dependency_overrides[require_authenticated_user] = _user
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    try:
        r = client.post("/api/projects/p-1/questionnaires/q-1/tokens", json={"ttl_hours": 168, "max_uses": 1})
        assert r.status_code == 502
        assert len(deleted_tokens) == 1
        assert len(rolled_back) == 1
    finally:
        app.dependency_overrides.clear()
