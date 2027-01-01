"""Phase 2 tests: auth enforcement, ownership scoping, project CRUD, dashboard stats, and tokens."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, hash_access_token, require_authenticated_user
from app.main import app


def _unconfigured_settings() -> Settings:
    return Settings(
        supabase_url="",
        supabase_anon_key="",
        supabase_service_role_key="",
    )


def _configured_settings() -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
        supabase_service_role_key="",
    )


def _fake_user() -> AuthenticatedUser:
    return AuthenticatedUser(
        user_id="user-owner-1",
        email="owner@example.com",
        access_token="fake-jwt-token",
    )


def test_projects_returns_503_when_supabase_unconfigured() -> None:
    app.dependency_overrides[get_settings] = _unconfigured_settings
    client = TestClient(app)
    try:
        resp = client.get("/api/projects")
        assert resp.status_code == 503
        assert "not configured" in resp.json()["detail"].lower()
    finally:
        app.dependency_overrides.clear()


def test_projects_requires_bearer_token_when_configured() -> None:
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        resp = client.get("/api/projects")
        assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_project_crud_and_ownership_scoping(monkeypatch) -> None:
    store: dict[str, dict[str, Any]] = {}

    def fake_rest_request(settings, method, path, *, bearer_token=None, params=None, json_body=None, prefer=None):
        assert bearer_token == "fake-jwt-token"
        if path == "projects" and method == "POST":
            assert json_body["owner_id"] == "user-owner-1"
            row = {
                "id": "proj-1",
                **json_body,
                "readiness_score": None,
                "created_at": "2027-01-01T10:00:00Z",
                "updated_at": "2027-01-01T10:00:00Z",
            }
            store["proj-1"] = row
            return [row]
        if path == "projects" and method == "GET":
            owner_filter = (params or {}).get("owner_id")
            id_filter = (params or {}).get("id")
            results = [
                r for r in store.values()
                if f"eq.{r['owner_id']}" == owner_filter
                and (id_filter is None or f"eq.{r['id']}" == id_filter)
            ]
            return results
        if path == "projects" and method == "PATCH":
            id_filter = (params or {}).get("id")
            owner_filter = (params or {}).get("owner_id")
            pid = (id_filter or "").replace("eq.", "")
            row = store.get(pid)
            if not row or f"eq.{row['owner_id']}" != owner_filter:
                return []
            row.update(json_body)
            return [row]
        if path == "projects" and method == "DELETE":
            id_filter = (params or {}).get("id")
            owner_filter = (params or {}).get("owner_id")
            pid = (id_filter or "").replace("eq.", "")
            row = store.get(pid)
            if not row or f"eq.{row['owner_id']}" != owner_filter:
                return []
            del store[pid]
            return [row]
        return []

    monkeypatch.setattr("app.api.routes.projects.rest_request", fake_rest_request)
    app.dependency_overrides[get_settings] = _configured_settings
    app.dependency_overrides[require_authenticated_user] = _fake_user
    client = TestClient(app)

    try:
        # Create
        create_resp = client.post(
            "/api/projects",
            json={
                "title": "Dental Clinic Portal",
                "client_name": "Dr. Rao",
                "source_channel": "whatsapp",
                "original_message": "Need online booking by next month.",
            },
        )
        assert create_resp.status_code == 201
        created = create_resp.json()
        assert created["id"] == "proj-1"
        assert created["status"] == "draft"
        assert created["owner_id"] == "user-owner-1"

        # List
        list_resp = client.get("/api/projects")
        assert list_resp.status_code == 200
        assert len(list_resp.json()) == 1

        # Update status
        patch_resp = client.patch("/api/projects/proj-1", json={"status": "awaiting_client"})
        assert patch_resp.status_code == 200
        assert patch_resp.json()["status"] == "awaiting_client"

        # Non-existent / cross-user ID returns 404
        missing_resp = client.get("/api/projects/other-users-proj")
        assert missing_resp.status_code == 404

        # Delete
        del_resp = client.delete("/api/projects/proj-1")
        assert del_resp.status_code == 204
        assert client.get("/api/projects").json() == []
    finally:
        app.dependency_overrides.clear()


def test_dashboard_stats_computed_from_stored_rows(monkeypatch) -> None:
    def fake_rest_request(settings, method, path, **kwargs):
        if path == "projects":
            return [
                {"id": "p1", "status": "draft", "readiness_score": None},
                {"id": "p2", "status": "awaiting_client", "readiness_score": 50},
                {"id": "p3", "status": "approved_locked", "readiness_score": 90},
            ]
        if path == "notifications":
            return [{"id": "n1"}, {"id": "n2"}]
        if path == "questionnaire_responses":
            return [{"id": "r1"}]
        return []

    monkeypatch.setattr("app.api.routes.projects.rest_request", fake_rest_request)
    app.dependency_overrides[get_settings] = _configured_settings
    app.dependency_overrides[require_authenticated_user] = _fake_user
    client = TestClient(app)

    try:
        resp = client.get("/api/dashboard/stats")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_projects"] == 3
        assert data["draft_count"] == 1
        assert data["awaiting_client_count"] == 1
        assert data["approved_locked_count"] == 1
        assert data["average_readiness_score"] == 70.0
        assert data["unread_notifications"] == 2
        assert data["questionnaire_responses_count"] == 1
    finally:
        app.dependency_overrides.clear()


def test_questionnaire_token_stores_only_sha256_hash(monkeypatch) -> None:
    stored_token_row: dict[str, Any] = {}

    def fake_rest_request(settings, method, path, *, bearer_token=None, params=None, json_body=None, prefer=None):
        if path == "questionnaires" and method == "GET":
            return [{"id": "q-1", "project_id": "p-1", "owner_id": "user-owner-1", "status": "active"}]
        if path == "questionnaire_access_tokens" and method == "POST":
            stored_token_row.update(json_body)
            return [{"id": "tok-1", **json_body}]
        if path == "rpc/get_questionnaire_by_token" and method == "POST":
            return {"title": "Active Form", "questions": []}
        return []

    monkeypatch.setattr("app.api.routes.tokens.rest_request", fake_rest_request)
    app.dependency_overrides[get_settings] = _configured_settings
    app.dependency_overrides[require_authenticated_user] = _fake_user
    client = TestClient(app)

    try:
        resp = client.post(
            "/api/projects/p-1/questionnaires/q-1/tokens",
            json={"ttl_hours": 48, "max_uses": 1},
        )
        assert resp.status_code == 201
        payload = resp.json()
        raw_token = payload["access_token"]
        assert len(raw_token) >= 32
        # Verify plaintext token is NEVER stored — only its SHA-256 hex digest
        assert "token_hash" in stored_token_row
        assert stored_token_row["token_hash"] != raw_token
        assert stored_token_row["token_hash"] == hash_access_token(raw_token)
        assert len(stored_token_row["token_hash"]) == 64
    finally:
        app.dependency_overrides.clear()


def test_public_questionnaire_rejects_short_invalid_token() -> None:
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        resp = client.get("/api/public/questionnaires/short")
        assert resp.status_code == 404
    finally:
        app.dependency_overrides.clear()
