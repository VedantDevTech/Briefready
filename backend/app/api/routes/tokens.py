"""Secure expiring questionnaire access token routes.

Guarantees that shareable tokens can ONLY be minted for published (active)
questionnaires:
- Rejects `closed` questionnaires with HTTP 409 Conflict.
- Auto-publishes `draft` questionnaires to `active` before minting the token,
  rolling back to `draft` if token storage fails.
- Verifies public accessibility via `get_questionnaire_by_token` before
  returning the raw token ONCE.
"""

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
    """Publish a draft questionnaire if needed, mint a SHA-256 expiring token, and verify it."""
    try:
        questionnaires = rest_request(
            settings,
            "GET",
            "questionnaires",
            bearer_token=user.access_token,
            params={
                "select": "id,project_id,owner_id,status",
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

    current_status = str(questionnaires[0].get("status") or "draft").lower()
    if current_status == "closed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This questionnaire is closed. Reopen it by setting its status to Active or Draft before sharing.",
        )

    auto_published = False
    if current_status != "active":
        try:
            updated = rest_request(
                settings,
                "PATCH",
                "questionnaires",
                bearer_token=user.access_token,
                params={
                    "id": f"eq.{questionnaire_id}",
                    "project_id": f"eq.{project_id}",
                    "owner_id": f"eq.{user.user_id}",
                },
                json_body={"status": "active"},
                prefer="return=representation",
            )
        except SupabaseClientError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to publish questionnaire before creating a shareable link.",
            )
        auto_published = True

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
        if auto_published:
            try:
                rest_request(
                    settings,
                    "PATCH",
                    "questionnaires",
                    bearer_token=user.access_token,
                    params={
                        "id": f"eq.{questionnaire_id}",
                        "project_id": f"eq.{project_id}",
                        "owner_id": f"eq.{user.user_id}",
                    },
                    json_body={"status": "draft"},
                )
            except SupabaseClientError:
                pass
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        if auto_published:
            try:
                rest_request(
                    settings,
                    "PATCH",
                    "questionnaires",
                    bearer_token=user.access_token,
                    params={
                        "id": f"eq.{questionnaire_id}",
                        "project_id": f"eq.{project_id}",
                        "owner_id": f"eq.{user.user_id}",
                    },
                    json_body={"status": "draft"},
                )
            except SupabaseClientError:
                pass
        raise HTTPException(status_code=500, detail="Failed to store access token.")

    token_id = rows[0]["id"]

    # Verify the minted link actually resolves publicly before returning it to the developer
    try:
        verified = rest_request(
            settings,
            "POST",
            "rpc/get_questionnaire_by_token",
            json_body={"p_raw_token": raw_token},
        )
    except SupabaseClientError as exc:
        verified = None
        verification_error = exc.detail
    else:
        verification_error = None

    if not verified:
        try:
            rest_request(
                settings,
                "DELETE",
                "questionnaire_access_tokens",
                bearer_token=user.access_token,
                params={"id": f"eq.{token_id}", "owner_id": f"eq.{user.user_id}"},
            )
        except SupabaseClientError:
            pass
        if auto_published:
            try:
                rest_request(
                    settings,
                    "PATCH",
                    "questionnaires",
                    bearer_token=user.access_token,
                    params={
                        "id": f"eq.{questionnaire_id}",
                        "project_id": f"eq.{project_id}",
                        "owner_id": f"eq.{user.user_id}",
                    },
                    json_body={"status": "draft"},
                )
            except SupabaseClientError:
                pass
        detail = (
            f"Could not verify public access for the generated link: {verification_error}"
            if verification_error
            else "The generated questionnaire link could not be verified as publicly accessible. Ensure the questionnaire is active and try again."
        )
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=detail)

    return QuestionnaireTokenResponse(
        id=token_id,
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
            detail="This questionnaire link is invalid or incomplete. Ask the developer for a fresh link.",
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
            detail="This questionnaire link is unavailable. It may have expired, been revoked, already been submitted, or the questionnaire may be closed.",
        )
    return result
