"""Secure expiring questionnaire access token routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.core.security import (
    AuthenticatedUser,
    generate_access_token,
    require_authenticated_user,
)
from app.schemas.projects import QuestionnaireTokenCreate, QuestionnaireTokenResponse
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(tags=["questionnaire-tokens"])


@router.post(
    "/projects/{project_id}/questionnaires/{questionnaire_id}/tokens",
    response_model=QuestionnaireTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_questionnaire_token(
    project_id: str,
    questionnaire_id: str,
    payload: QuestionnaireTokenCreate,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> QuestionnaireTokenResponse:
    """Mint a cryptographically random expiring access token for a questionnaire.

    Stores ONLY the SHA-256 hex digest in PostgreSQL and returns the raw token ONCE.
    """
    try:
        questionnaires = rest_request(
            settings,
            "GET",
            "questionnaires",
            bearer_token=user.access_token,
            params={
                "select": "id,project_id,owner_id",
                "id": f"eq.{questionnaire_id}",
                "project_id": f"eq.{project_id}",
                "owner_id": f"eq.{user.user_id}",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not questionnaires:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Questionnaire not found for this project.",
        )

    raw_token, token_hash, expires_at = generate_access_token(ttl_hours=payload.ttl_hours)
    body = {
        "questionnaire_id": questionnaire_id,
        "project_id": project_id,
        "owner_id": user.user_id,
        "token_hash": token_hash,
        "expires_at": expires_at.isoformat(),
        "max_uses": payload.max_uses,
    }
    try:
        rows = rest_request(
            settings,
            "POST",
            "questionnaire_access_tokens",
            bearer_token=user.access_token,
            json_body=body,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=500, detail="Failed to store access token.")

    return QuestionnaireTokenResponse(
        id=rows[0]["id"],
        questionnaire_id=questionnaire_id,
        project_id=project_id,
        access_token=raw_token,
        expires_at=expires_at,
        max_uses=payload.max_uses,
    )


@router.get("/public/questionnaires/{raw_token}")
def resolve_public_questionnaire(
    raw_token: str,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Resolve an active questionnaire strictly through the SHA-256 token RPC."""
    if len(raw_token) < 24:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Questionnaire link is invalid or expired.",
        )

    try:
        result = rest_request(
            settings,
            "POST",
            "rpc/get_questionnaire_by_token",
            json_body={"p_raw_token": raw_token},
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Questionnaire link is invalid, expired, or revoked.",
        )
    return result
