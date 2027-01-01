"""Tests for stateless rate-limited Guest Demo Mode and ephemeral shareable links."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.rate_limit import guest_demo_limiter
from app.main import app
from app.schemas.analysis import RawFinding, RawGeminiAnalysis
from app.schemas.questionnaire import QuestionnaireQuestionSchema, QuestionnaireSchemaOutput
from app.services.guest_store import guest_demo_store


def _settings(gemini_key: str = "test-key") -> Settings:
    return Settings(gemini_api_key=gemini_key)


def test_guest_demo_fails_closed_without_gemini_key() -> None:
    guest_demo_limiter.reset()
    app.dependency_overrides[get_settings] = lambda: _settings("")
    client = TestClient(app)
    try:
        r = client.post("/api/demo/analyse", json={"original_message": "We need a booking website for our dental clinic."})
        assert r.status_code == 503
    finally:
        app.dependency_overrides.clear()
        guest_demo_limiter.reset()


def test_guest_demo_analyse_enforces_rate_limit(monkeypatch) -> None:
    guest_demo_limiter.reset()
    monkeypatch.setattr(
        "app.api.routes.guest_demo.analyse_with_gemini",
        lambda s, m: RawGeminiAnalysis(
            detected_language="English",
            project_objective="Dental clinic site",
            project_category="Healthcare Website",
            confirmed_requirements=[
                RawFinding(category="Core", statement="Online booking", evidence_quotes=["booking website"]),
            ],
        ),
    )
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    payload = {"original_message": "We need a booking website for our dental clinic."}
    try:
        for _ in range(4):
            r = client.post("/api/demo/analyse", json=payload)
            assert r.status_code == 200
            assert r.json()["persisted_to_project_id"] is None
        assert client.post("/api/demo/analyse", json=payload).status_code == 429
    finally:
        app.dependency_overrides.clear()
        guest_demo_limiter.reset()


def test_guest_demo_questionnaire_returns_schema_without_persistence(monkeypatch) -> None:
    guest_demo_limiter.reset()
    monkeypatch.setattr(
        "app.api.routes.guest_demo.generate_questionnaire_with_gemini",
        lambda *a, **k: QuestionnaireSchemaOutput(
            title="Demo Clarification",
            questions=[QuestionnaireQuestionSchema(id="q1", label="Budget range?", input_type="budget")],
        ),
    )
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    try:
        r = client.post(
            "/api/demo/questionnaire",
            json={"project_title": "Demo Site", "unresolved_requirements": ["Budget missing"]},
        )
        assert r.status_code == 200
        assert r.json()["title"] == "Demo Clarification"
    finally:
        app.dependency_overrides.clear()
        guest_demo_limiter.reset()


def test_guest_share_link_lifecycle_and_owner_isolation() -> None:
    guest_demo_limiter.reset()
    guest_demo_store.clear()
    client = TestClient(app)
    try:
        # 1. Create ephemeral share link
        create_resp = client.post(
            "/api/demo/questionnaire/share",
            json={
                "title": "Clinic Demo Form",
                "description": "Tell us your budget.",
                "questions": [{"id": "q1", "label": "Budget?", "input_type": "budget"}],
            },
        )
        assert create_resp.status_code == 201
        share_token = create_resp.json()["share_token"]
        owner_secret = create_resp.json()["owner_secret"]

        # 2. Separate browser session fetches & submits response
        pub = client.get(f"/api/demo/q/{share_token}")
        assert pub.status_code == 200
        assert pub.json()["title"] == "Clinic Demo Form"

        sub = client.post(
            f"/api/demo/q/{share_token}/submit",
            json={
                "respondent_name": "Judge Client",
                "answers": {"q1": "$5,000 USD"},
                "unanswered_question_ids": [],
            },
        )
        assert sub.status_code == 201

        # 3. Wrong/missing owner secret MUST be rejected with 403!
        assert client.get(f"/api/demo/q/{share_token}/responses").status_code == 403
        assert client.get(
            f"/api/demo/q/{share_token}/responses",
            headers={"X-Demo-Owner-Secret": "wrong-secret"},
        ).status_code == 403

        # 4. Originating guest session retrieves response cleanly!
        owner_get = client.get(
            f"/api/demo/q/{share_token}/responses",
            headers={"X-Demo-Owner-Secret": owner_secret},
        )
        assert owner_get.status_code == 200
        assert owner_get.json()["responses"][0]["answers"]["responses"]["q1"] == "$5,000 USD"
        assert client.get("/api/demo/q/nonexistent-token-123456").status_code == 404
    finally:
        guest_demo_store.clear()
        guest_demo_limiter.reset()
