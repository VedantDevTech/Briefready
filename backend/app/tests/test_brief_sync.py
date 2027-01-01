"""Tests for automatic mapping of verified findings & client responses into a draft brief."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.main import app
from app.services.brief_sync import build_synced_draft_brief


def test_build_synced_draft_reconciles_resolved_and_keeps_undecided() -> None:
    draft = build_synced_draft_brief(
        project={"id": "p-1", "original_message": "Need a booking website."},
        findings=[
            {
                "category": "Core Functionality",
                "statement": "Online appointment booking",
                "status": "confirmed",
                "provenance": "client_message",
            },
            {
                "category": "Budget",
                "statement": "Budget range missing",
                "status": "missing",
                "provenance": "ai_suggestion",
            },
            {
                "category": "Reminders",
                "statement": "SMS vs WhatsApp reminders unclear",
                "status": "unclear",
                "provenance": "client_message",
            },
        ],
        questionnaires=[
            {
                "id": "qn-1",
                "questions": [
                    {"id": "q1", "label": "Target budget range", "input_type": "budget"},
                    {"id": "q2", "label": "Visual style preferences", "input_type": "visual_preference"},
                    {"id": "q3", "label": "Preferred launch date", "input_type": "date"},
                    {"id": "q4", "label": "Reminder channel", "input_type": "text"},
                ],
            }
        ],
        responses=[
            {
                "questionnaire_id": "qn-1",
                "respondent_name": "Dr. Rao",
                "answers": {
                    "provenance": "client_answer",
                    "responses": {
                        "q1": "$6,000 USD",
                        "q2": {"selected_styles": ["minimalist", "elegant"]},
                        "q4": "Not sure yet, maybe later",
                    },
                    "unanswered_question_ids": ["q3"],
                },
            }
        ],
    )

    assert "[client_message] Online appointment booking" in draft.content.confirmed_scope
    assert "$6,000 USD" in draft.content.budget
    assert "minimalist, elegant" in draft.content.design_preferences
    assert draft.content.deadline == "To be confirmed"

    unresolved_text = "\n".join(draft.content.unresolved_decisions)
    # Resolved Budget missing finding must be reconciled away!
    assert "Budget range missing" not in unresolved_text
    # Undecided answer, unanswered date, and unclear reminders MUST stay unresolved
    assert "Not sure yet, maybe later" in unresolved_text
    assert "SMS vs WhatsApp reminders unclear" in unresolved_text
    assert "Preferred launch date" in unresolved_text


def test_never_promotes_ambiguous_raw_message_to_confirmed_scope() -> None:
    draft = build_synced_draft_brief(
        project={"id": "p-2", "original_message": "Maybe build an app like Uber sometime soon, budget TBD."},
        findings=[],
        questionnaires=[],
        responses=[],
    )
    assert "Maybe build an app like Uber" not in draft.content.confirmed_scope
    assert draft.content.confirmed_scope.startswith("To be confirmed")


def test_conflicting_client_answers_flagged_unresolved() -> None:
    draft = build_synced_draft_brief(
        project={"id": "p-3", "original_message": "Clinic site"},
        findings=[{"category": "Budget", "statement": "Budget missing", "status": "missing", "provenance": "ai_suggestion"}],
        questionnaires=[{"id": "qn-1", "questions": [{"id": "q1", "label": "Budget", "input_type": "budget"}]}],
        responses=[
            {"questionnaire_id": "qn-1", "respondent_name": "Alice", "answers": {"responses": {"q1": "$5,000"}}},
            {"questionnaire_id": "qn-1", "respondent_name": "Bob", "answers": {"responses": {"q1": "$9,000"}}},
        ],
    )
    assert "To be confirmed (conflicting answers" in draft.content.budget
    assert any("conflicting client answers" in u for u in draft.content.unresolved_decisions)


def test_sync_from_responses_endpoint_creates_incremented_draft(monkeypatch) -> None:
    def fake_rest(settings, method, path, **kwargs):
        if path == "projects" and method == "GET":
            return [{"id": "p-1", "owner_id": "dev-1", "original_message": "Clinic site"}]
        if path == "requirement_findings" and method == "GET":
            return [{"category": "Budget", "statement": "Budget missing", "status": "missing", "provenance": "ai_suggestion"}]
        if path == "questionnaires" and method == "GET":
            return [{"id": "qn-1", "questions": [{"id": "q1", "label": "Budget", "input_type": "budget"}]}]
        if path == "questionnaire_responses" and method == "GET":
            return [
                {
                    "questionnaire_id": "qn-1",
                    "respondent_name": "Dr. Rao",
                    "answers": {"responses": {"q1": "$7,500"}, "unanswered_question_ids": []},
                }
            ]
        if path == "brief_versions" and method == "GET":
            return [{"version_number": 1}]
        if path == "brief_versions" and method == "POST":
            return [{"id": "b-2", **kwargs["json_body"]}]
        return []

    monkeypatch.setattr("app.api.routes.briefs.rest_request", fake_rest)
    app.dependency_overrides[get_settings] = lambda: Settings(
        supabase_url="https://example.supabase.co",
        supabase_anon_key="test-anon-key",
    )
    app.dependency_overrides[require_authenticated_user] = lambda: AuthenticatedUser(
        user_id="dev-1", email="dev@example.com", access_token="jwt-1"
    )
    client = TestClient(app)
    try:
        resp = client.post("/api/projects/p-1/briefs/sync-from-responses")
        assert resp.status_code == 201
        data = resp.json()
        assert data["version_number"] == 2
        assert data["is_locked"] is False
        assert "$7,500" in data["content"]["budget"]
    finally:
        app.dependency_overrides.clear()
