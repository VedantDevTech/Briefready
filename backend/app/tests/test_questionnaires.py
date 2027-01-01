"""Tests for Phase 4 AI-generated adaptive questionnaires and client submissions."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.main import app
from app.schemas.questionnaire import (
    ConditionalVisibilityRule,
    QuestionnaireQuestionSchema,
    QuestionnaireSchemaOutput,
    VISUAL_STYLE_DEFAULTS,
)
from app.services.gemini_service import GeminiServiceError
from app.services.questionnaire_service import (
    parse_raw_questionnaire_json,
    sanitize_questionnaire_schema,
)


def _configured_settings() -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
        gemini_api_key="test-gemini-key",
    )


def _no_gemini_settings() -> Settings:
    return Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
        gemini_api_key="",
    )


def _fake_user() -> AuthenticatedUser:
    return AuthenticatedUser(user_id="dev-1", email="dev@example.com", access_token="jwt-1")


def test_sanitize_strips_dangling_condition_and_adds_visual_styles() -> None:
    raw = QuestionnaireSchemaOutput(
        title="Clinic Site Clarification",
        description="Please clarify design and booking details.",
        questions=[
            QuestionnaireQuestionSchema(
                id="q1",
                label="Do you need user logins?",
                input_type="radio",
                conditional_visibility=ConditionalVisibilityRule(
                    depends_on_question_id="q999", operator="equals", value="yes"
                ),
            ),
            QuestionnaireQuestionSchema(
                id="q2",
                label="Select preferred visual design styles",
                input_type="visual_preference",
            ),
            QuestionnaireQuestionSchema(
                id="q3",
                label="Which authentication methods?",
                input_type="multi_select",
                conditional_visibility=ConditionalVisibilityRule(
                    depends_on_question_id="q1", operator="equals", value="yes"
                ),
            ),
        ],
    )
    cleaned = sanitize_questionnaire_schema(raw)
    # Dangling condition stripped
    assert cleaned.questions[0].conditional_visibility is None
    # Valid forward condition preserved
    assert cleaned.questions[2].conditional_visibility is not None
    assert cleaned.questions[2].conditional_visibility.depends_on_question_id == "q1"
    # All 6 required visual styles populated
    style_vals = {o.value for o in cleaned.questions[1].options}
    assert set(VISUAL_STYLE_DEFAULTS).issubset(style_vals)


def test_malformed_questionnaire_json_raises_502() -> None:
    try:
        parse_raw_questionnaire_json("not-json-at-all")
        raise AssertionError("Expected GeminiServiceError")
    except GeminiServiceError as exc:
        assert exc.status_code == 502


def test_generate_fails_closed_without_gemini_key(monkeypatch) -> None:
    monkeypatch.setattr(
        "app.api.routes.questionnaires.rest_request",
        lambda *args, **kwargs: [{"id": "p-1", "title": "Clinic"}],
    )
    app.dependency_overrides[get_settings] = _no_gemini_settings
    app.dependency_overrides[require_authenticated_user] = _fake_user
    client = TestClient(app)
    try:
        resp = client.post(
            "/api/questionnaires/generate",
            json={"project_id": "p-1", "unresolved_requirements": ["Budget missing"]},
        )
        assert resp.status_code == 503
    finally:
        app.dependency_overrides.clear()


def test_end_to_end_generate_edit_and_submit_preserves_provenance(monkeypatch) -> None:
    captured_submission: dict[str, Any] = {}

    def fake_gemini(*args, **kwargs):
        return QuestionnaireSchemaOutput(
            title="Clinic Clarification Form",
            description="Quick follow-up questions",
            questions=[
                QuestionnaireQuestionSchema(
                    id="q1",
                    label="What is your target budget range?",
                    input_type="budget",
                    priority="critical",
                ),
                QuestionnaireQuestionSchema(
                    id="q2",
                    label="Choose design directions",
                    input_type="visual_preference",
                    priority="medium",
                ),
            ],
        )

    def fake_rest(settings, method, path, *, bearer_token=None, params=None, json_body=None, prefer=None):
        if path == "projects" and method == "GET":
            return [{"id": "p-1", "title": "Dental Clinic"}]
        if path == "questionnaires" and method == "POST":
            return [
                {
                    "id": "qn-1",
                    **json_body,
                    "created_at": "2027-01-01T10:00:00Z",
                    "updated_at": "2027-01-01T10:00:00Z",
                }
            ]
        if path == "questionnaires" and method == "PATCH":
            return [
                {
                    "id": "qn-1",
                    "project_id": "p-1",
                    "owner_id": "dev-1",
                    "title": json_body.get("title", "Clinic Clarification Form"),
                    "description": json_body.get("description", ""),
                    "questions": json_body.get("questions", []),
                    "status": json_body.get("status", "active"),
                    "created_at": "2027-01-01T10:00:00Z",
                    "updated_at": "2027-01-01T10:05:00Z",
                }
            ]
        if path == "rpc/submit_questionnaire_response" and method == "POST":
            captured_submission.update(json_body)
            return "resp-123"
        return []

    monkeypatch.setattr("app.api.routes.questionnaires.generate_questionnaire_with_gemini", fake_gemini)
    monkeypatch.setattr("app.api.routes.questionnaires.rest_request", fake_rest)
    app.dependency_overrides[get_settings] = _configured_settings
    app.dependency_overrides[require_authenticated_user] = _fake_user
    client = TestClient(app)

    try:
        # 1. Generate
        gen_resp = client.post(
            "/api/questionnaires/generate",
            json={
                "project_id": "p-1",
                "project_title": "Dental Clinic",
                "unresolved_requirements": ["Budget missing", "Design style unclear"],
            },
        )
        assert gen_resp.status_code == 200
        assert gen_resp.json()["id"] == "qn-1"

        # 2. Edit & activate
        edit_resp = client.put(
            "/api/questionnaires/qn-1",
            json={"title": "Updated Clinic Form", "status": "active"},
        )
        assert edit_resp.status_code == 200
        assert edit_resp.json()["status"] == "active"

        # 3. Client submission via valid-length token preserves provenance & unanswered fields
        raw_token = "a" * 32
        sub_resp = client.post(
            f"/api/public/questionnaires/{raw_token}/submit",
            json={
                "respondent_name": "Dr. Rao",
                "respondent_email": "rao@clinic.example",
                "answers": {"q2": {"selected_styles": ["minimalist", "elegant"]}},
                "skipped_question_ids": [],
                "unanswered_question_ids": ["q1"],
            },
        )
        assert sub_resp.status_code == 201
        assert sub_resp.json()["response_id"] == "resp-123"
        assert captured_submission["p_answers"]["provenance"] == "client_answer"
        assert captured_submission["p_answers"]["unanswered_question_ids"] == ["q1"]
    finally:
        app.dependency_overrides.clear()


def test_submit_rejects_short_invalid_token() -> None:
    app.dependency_overrides[get_settings] = _configured_settings
    client = TestClient(app)
    try:
        resp = client.post(
            "/api/public/questionnaires/too-short/submit",
            json={"respondent_name": "Test", "answers": {}},
        )
        assert resp.status_code == 404
    finally:
        app.dependency_overrides.clear()
