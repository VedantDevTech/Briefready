"""Editable project brief versions, ScopeLock, ScopeDiff, client approvals, and email notifications."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.config import Settings, get_settings
from app.core.security import (
    AuthenticatedUser,
    generate_access_token,
    require_authenticated_user,
)
from app.schemas.briefs import (
    BriefTokenCreate,
    BriefTokenResponse,
    BriefVersionCreate,
    BriefVersionResponse,
    BriefVersionUpdate,
    ClientDecisionRequest,
    EmailDeliveryResult,
    EmailNotificationRequest,
    ScopeDiffResponse,
)
from app.services.brief_sync import build_synced_draft_brief
from app.services.email_service import send_email_notification
from app.services.scope_diff import compute_scope_diff
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(tags=["briefs"])


@router.get("/projects/{project_id}/briefs", response_model=list[BriefVersionResponse])
def list_brief_versions(
    project_id: str,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> list[BriefVersionResponse]:
    """List all brief versions (draft, in_review, approved/locked) for an owned project."""
    try:
        rows = rest_request(
            settings,
            "GET",
            "brief_versions",
            bearer_token=user.access_token,
            params={
                "select": "*",
                "project_id": f"eq.{project_id}",
                "owner_id": f"eq.{user.user_id}",
                "order": "version_number.desc",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return [BriefVersionResponse(**r) for r in (rows or [])]


@router.post(
    "/projects/{project_id}/briefs",
    response_model=BriefVersionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_brief_version(
    project_id: str,
    payload: BriefVersionCreate,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> BriefVersionResponse:
    """Create a new draft brief version without overwriting any previously locked approved version."""
    try:
        existing = (
            rest_request(
                settings,
                "GET",
                "brief_versions",
                bearer_token=user.access_token,
                params={
                    "select": "version_number",
                    "project_id": f"eq.{project_id}",
                    "owner_id": f"eq.{user.user_id}",
                    "order": "version_number.desc",
                    "limit": "1",
                },
            )
            or []
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    next_version = (int(existing[0]["version_number"]) + 1) if existing else 1
    body = {
        "project_id": project_id,
        "owner_id": user.user_id,
        "version_number": next_version,
        "summary": payload.summary.strip(),
        "content": payload.content.model_dump(),
        "deliverables": [d.model_dump() for d in payload.deliverables],
        "acceptance_criteria": payload.acceptance_criteria,
        "status": "draft",
        "is_locked": False,
    }
    try:
        rows = rest_request(
            settings,
            "POST",
            "brief_versions",
            bearer_token=user.access_token,
            json_body=body,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=500, detail="Failed to create brief version.")
    return BriefVersionResponse(**rows[0])


@router.put(
    "/projects/{project_id}/briefs/{brief_id}",
    response_model=BriefVersionResponse,
)
def update_brief_version(
    project_id: str,
    brief_id: str,
    payload: BriefVersionUpdate,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> BriefVersionResponse:
    """Update an unlocked draft brief version. Locked approved versions return 409 Conflict (ScopeLock)."""
    try:
        current = rest_request(
            settings,
            "GET",
            "brief_versions",
            bearer_token=user.access_token,
            params={
                "select": "id,is_locked,status",
                "id": f"eq.{brief_id}",
                "project_id": f"eq.{project_id}",
                "owner_id": f"eq.{user.user_id}",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not current:
        raise HTTPException(status_code=404, detail="Brief version not found.")

    if current[0].get("is_locked"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="ScopeLock active: approved brief versions are immutable. Create a new draft version to make changes.",
        )

    updates: dict[str, Any] = {}
    if payload.summary is not None:
        updates["summary"] = payload.summary.strip()
    if payload.content is not None:
        updates["content"] = payload.content.model_dump()
    if payload.deliverables is not None:
        updates["deliverables"] = [d.model_dump() for d in payload.deliverables]
    if payload.acceptance_criteria is not None:
        updates["acceptance_criteria"] = payload.acceptance_criteria
    if payload.status is not None:
        updates["status"] = payload.status

    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    try:
        rows = rest_request(
            settings,
            "PATCH",
            "brief_versions",
            bearer_token=user.access_token,
            params={
                "id": f"eq.{brief_id}",
                "project_id": f"eq.{project_id}",
                "owner_id": f"eq.{user.user_id}",
                "is_locked": "eq.false",
            },
            json_body=updates,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Brief version could not be updated because it is locked or missing.",
        )
    return BriefVersionResponse(**rows[0])


@router.get("/projects/{project_id}/briefs/diff", response_model=ScopeDiffResponse)
def get_scope_diff(
    project_id: str,
    from_version: int = Query(..., ge=1),
    to_version: int = Query(..., ge=1),
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> ScopeDiffResponse:
    """Compute structured ScopeDiff between two versions of an owned project's brief."""
    try:
        rows = (
            rest_request(
                settings,
                "GET",
                "brief_versions",
                bearer_token=user.access_token,
                params={
                    "select": "*",
                    "project_id": f"eq.{project_id}",
                    "owner_id": f"eq.{user.user_id}",
                    "version_number": f"in.({from_version},{to_version})",
                },
            )
            or []
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    by_version = {int(r["version_number"]): r for r in rows}
    if from_version not in by_version or to_version not in by_version:
        raise HTTPException(
            status_code=404,
            detail="One or both requested brief versions were not found.",
        )

    return compute_scope_diff(by_version[from_version], by_version[to_version])


@router.post(
    "/projects/{project_id}/briefs/sync-from-responses",
    response_model=BriefVersionResponse,
    status_code=status.HTTP_201_CREATED,
)
def sync_brief_from_client_responses(
    project_id: str,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> BriefVersionResponse:
    """Create a new draft brief version combining verified findings and submitted client answers.

    Never overwrites locked approved brief versions and preserves source provenance
    and unanswered/unresolved decisions as 'To be confirmed'.
    """
    try:
        projects = rest_request(
            settings,
            "GET",
            "projects",
            bearer_token=user.access_token,
            params={
                "select": "*",
                "id": f"eq.{project_id}",
                "owner_id": f"eq.{user.user_id}",
            },
        )
        if not projects:
            raise HTTPException(status_code=404, detail="Project not found.")

        findings = (
            rest_request(
                settings,
                "GET",
                "requirement_findings",
                bearer_token=user.access_token,
                params={
                    "select": "*",
                    "project_id": f"eq.{project_id}",
                    "owner_id": f"eq.{user.user_id}",
                },
            )
            or []
        )
        questionnaires = (
            rest_request(
                settings,
                "GET",
                "questionnaires",
                bearer_token=user.access_token,
                params={
                    "select": "id,questions",
                    "project_id": f"eq.{project_id}",
                    "owner_id": f"eq.{user.user_id}",
                },
            )
            or []
        )
        responses = (
            rest_request(
                settings,
                "GET",
                "questionnaire_responses",
                bearer_token=user.access_token,
                params={
                    "select": "*",
                    "project_id": f"eq.{project_id}",
                    "owner_id": f"eq.{user.user_id}",
                    "order": "submitted_at.asc",
                },
            )
            or []
        )
        existing = (
            rest_request(
                settings,
                "GET",
                "brief_versions",
                bearer_token=user.access_token,
                params={
                    "select": "version_number",
                    "project_id": f"eq.{project_id}",
                    "owner_id": f"eq.{user.user_id}",
                    "order": "version_number.desc",
                    "limit": "1",
                },
            )
            or []
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    draft_payload = build_synced_draft_brief(
        project=projects[0],
        findings=findings,
        questionnaires=questionnaires,
        responses=responses,
    )
    next_version = (int(existing[0]["version_number"]) + 1) if existing else 1
    body = {
        "project_id": project_id,
        "owner_id": user.user_id,
        "version_number": next_version,
        "summary": draft_payload.summary,
        "content": draft_payload.content.model_dump(),
        "deliverables": [d.model_dump() for d in draft_payload.deliverables],
        "acceptance_criteria": draft_payload.acceptance_criteria,
        "status": "draft",
        "is_locked": False,
    }
    try:
        rows = rest_request(
            settings,
            "POST",
            "brief_versions",
            bearer_token=user.access_token,
            json_body=body,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=500, detail="Failed to create synced draft brief.")
    return BriefVersionResponse(**rows[0])


@router.post(
    "/projects/{project_id}/briefs/{brief_id}/tokens",
    response_model=BriefTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_brief_review_token(
    project_id: str,
    brief_id: str,
    payload: BriefTokenCreate,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> BriefTokenResponse:
    """Mint a secure expiring SHA-256-hashed link for client brief review & approval."""
    raw_token, token_hash, expires_at = generate_access_token(ttl_hours=payload.ttl_hours)
    body = {
        "brief_version_id": brief_id,
        "project_id": project_id,
        "owner_id": user.user_id,
        "token_hash": token_hash,
        "expires_at": expires_at.isoformat(),
    }
    try:
        rows = rest_request(
            settings,
            "POST",
            "brief_access_tokens",
            bearer_token=user.access_token,
            json_body=body,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=500, detail="Failed to store brief review token.")
    return BriefTokenResponse(
        id=rows[0]["id"],
        brief_version_id=brief_id,
        project_id=project_id,
        access_token=raw_token,
        expires_at=expires_at,
    )


@router.get("/public/briefs/{raw_token}")
def get_public_brief(
    raw_token: str,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Resolve a client brief review link strictly via SHA-256 token RPC."""
    if len(raw_token) < 24:
        raise HTTPException(status_code=404, detail="Brief review link is invalid or expired.")
    try:
        result = rest_request(
            settings,
            "POST",
            "rpc/get_brief_by_token",
            json_body={"p_raw_token": raw_token},
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Brief review link is invalid, expired, or revoked.",
        )
    return result


@router.post("/public/briefs/{raw_token}/decision")
def submit_public_brief_decision(
    raw_token: str,
    payload: ClientDecisionRequest,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Submit a client approval (ScopeLock) or change request via expiring token RPC."""
    if len(raw_token) < 24:
        raise HTTPException(status_code=404, detail="Brief review link is invalid or expired.")
    try:
        result = rest_request(
            settings,
            "POST",
            "rpc/submit_brief_decision",
            json_body={
                "p_raw_token": raw_token,
                "p_approver_name": payload.approver_name.strip(),
                "p_approver_email": payload.approver_email.strip(),
                "p_decision": payload.decision,
                "p_comments": payload.comments.strip(),
            },
        )
    except SupabaseClientError as exc:
        mapped = 404 if exc.status_code in (400, 401, 403, 404) else exc.status_code
        raise HTTPException(status_code=mapped, detail=exc.detail) from exc
    return result


@router.post("/notifications/email", response_model=EmailDeliveryResult)
def dispatch_email_notification(
    payload: EmailNotificationRequest,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> EmailDeliveryResult:
    """Send a transactional email notification with truthful delivery state."""
    return send_email_notification(settings, payload)
