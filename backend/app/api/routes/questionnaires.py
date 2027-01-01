"""Questionnaire generation, editing, client submission, and response routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.schemas.questionnaire import (
    ClientResponseRecord,
    ClientResponseSubmitRequest,
    QuestionnaireGenerateRequest,
    QuestionnaireRecordResponse,
    QuestionnaireSchemaOutput,
    QuestionnaireUpdateRequest,
)
from app.services.gemini_service import GeminiServiceError
from app.services.questionnaire_service import (
    generate_questionnaire_with_gemini,
    sanitize_questionnaire_schema,
)
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(tags=["questionnaires"])


@router.post("/questionnaires/generate", response_model=QuestionnaireSchemaOutput | QuestionnaireRecordResponse)
def generate_questionnaire(
    payload: QuestionnaireGenerateRequest,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> Any:
    """Generate a personalised adaptive questionnaire from unresolved project requirements."""
    # Verify project ownership first and pull original message for contextual generation
    try:
        projects = rest_request(
            settings,
            "GET",
            "projects",
            bearer_token=user.access_token,
            params={
                "select": "id,title,original_message",
                "id": f"eq.{payload.project_id}",
                "owner_id": f"eq.{user.user_id}",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not projects:
        raise HTTPException(status_code=404, detail="Project not found or not owned by user.")

    original_message = str(projects[0].get("original_message") or "")
    confirmed: list[str] = []
    unresolved = list(payload.unresolved_requirements)
    try:
        findings = rest_request(
            settings,
            "GET",
            "requirement_findings",
            bearer_token=user.access_token,
            params={
                "select": "category,statement,status",
                "project_id": f"eq.{payload.project_id}",
                "owner_id": f"eq.{user.user_id}",
            },
        ) or []
        confirmed = [
            f"[{f.get('category', 'General')}] {f.get('statement', '')}"
            for f in findings
            if f.get("status") == "confirmed" and f.get("statement")
        ]
        if not unresolved:
            unresolved = [
                f"[{f.get('category', 'General')}] {f.get('statement', '')}"
                for f in findings
                if f.get("status") in ("unclear", "missing") and f.get("statement")
            ]
    except SupabaseClientError as exc:
        if not unresolved:
            raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    try:
        schema = generate_questionnaire_with_gemini(
            settings,
            project_title=payload.project_title or projects[0].get("title", "Project Clarification"),
            project_category=payload.project_category,
            unresolved_requirements=unresolved,
            include_visual_preferences=payload.include_visual_preferences,
            original_message=original_message,
            confirmed_requirements=confirmed,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not payload.persist:
        return schema

    body = {
        "project_id": payload.project_id,
        "owner_id": user.user_id,
        "title": schema.title,
        "description": schema.description,
        "questions": [q.model_dump() for q in schema.questions],
        "status": "draft",
    }
    try:
        rows = rest_request(
            settings,
            "POST",
            "questionnaires",
            bearer_token=user.access_token,
            json_body=body,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=500, detail="Failed to persist questionnaire.")
    return QuestionnaireRecordResponse(**rows[0])


@router.get("/questionnaires", response_model=list[QuestionnaireRecordResponse])
def list_questionnaires(
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> list[QuestionnaireRecordResponse]:
    """List questionnaires owned by the authenticated developer."""
    try:
        rows = rest_request(
            settings,
            "GET",
            "questionnaires",
            bearer_token=user.access_token,
            params={
                "select": "*",
                "owner_id": f"eq.{user.user_id}",
                "order": "updated_at.desc",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return [QuestionnaireRecordResponse(**r) for r in (rows or [])]


@router.put("/questionnaires/{questionnaire_id}", response_model=QuestionnaireRecordResponse)
def update_questionnaire(
    questionnaire_id: str,
    payload: QuestionnaireUpdateRequest,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> QuestionnaireRecordResponse:
    """Edit questionnaire title, description, questions, or status (owner-only)."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    if "questions" in updates and payload.questions is not None:
        sanitized = sanitize_questionnaire_schema(
            QuestionnaireSchemaOutput(
                title=payload.title or "Questionnaire",
                description=payload.description or "",
                questions=payload.questions,
            )
        )
        updates["questions"] = [q.model_dump() for q in sanitized.questions]

    try:
        rows = rest_request(
            settings,
            "PATCH",
            "questionnaires",
            bearer_token=user.access_token,
            params={"id": f"eq.{questionnaire_id}", "owner_id": f"eq.{user.user_id}"},
            json_body=updates,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=404, detail="Questionnaire not found.")
    return QuestionnaireRecordResponse(**rows[0])


@router.post("/public/questionnaires/{raw_token}/submit", status_code=status.HTTP_201_CREATED)
def submit_public_questionnaire(
    raw_token: str,
    payload: ClientResponseSubmitRequest,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Submit a client questionnaire response strictly via the expiring SHA-256 token RPC.

    Preserves provenance and explicitly stores unanswered/skipped question metadata
    without converting undecided fields into confirmed requirements.
    """
    if len(raw_token) < 24:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Questionnaire link is invalid or expired.",
        )

    structured_answers = {
        "provenance": "client_answer",
        "responses": payload.answers,
        "skipped_question_ids": payload.skipped_question_ids,
        "unanswered_question_ids": payload.unanswered_question_ids,
    }

    try:
        response_id = rest_request(
            settings,
            "POST",
            "rpc/submit_questionnaire_response",
            json_body={
                "p_raw_token": raw_token,
                "p_respondent_name": payload.respondent_name.strip(),
                "p_respondent_email": payload.respondent_email.strip() if payload.respondent_email else None,
                "p_answers": structured_answers,
            },
        )
    except SupabaseClientError as exc:
        mapped = 404 if exc.status_code in (400, 401, 403, 404) else exc.status_code
        raise HTTPException(status_code=mapped, detail=exc.detail) from exc

    return {"response_id": response_id, "status": "submitted"}


@router.get("/responses", response_model=list[ClientResponseRecord])
def list_client_responses(
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> list[ClientResponseRecord]:
    """List submitted client questionnaire responses owned by the authenticated developer."""
    try:
        rows = rest_request(
            settings,
            "GET",
            "questionnaire_responses",
            bearer_token=user.access_token,
            params={
                "select": "*",
                "owner_id": f"eq.{user.user_id}",
                "order": "submitted_at.desc",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return [ClientResponseRecord(**r) for r in (rows or [])]
