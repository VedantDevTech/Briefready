"""Project CRUD and live dashboard statistics routes (owner-scoped via RLS + JWT)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.schemas.projects import (
    DashboardStatsResponse,
    ProjectCreate,
    ProjectResponse,
    ProjectUpdate,
    ProjectWorkflowStatus,
)
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(tags=["projects"])


def _handle_sb_error(exc: SupabaseClientError) -> None:
    raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get("/dashboard/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> DashboardStatsResponse:
    """Compute live dashboard statistics from the authenticated developer's stored rows."""
    try:
        projects: list[dict[str, Any]] = (
            rest_request(
                settings,
                "GET",
                "projects",
                bearer_token=user.access_token,
                params={"select": "id,status,readiness_score", "owner_id": f"eq.{user.user_id}"},
            )
            or []
        )
        notifications: list[dict[str, Any]] = (
            rest_request(
                settings,
                "GET",
                "notifications",
                bearer_token=user.access_token,
                params={
                    "select": "id",
                    "owner_id": f"eq.{user.user_id}",
                    "is_read": "eq.false",
                },
            )
            or []
        )
        responses: list[dict[str, Any]] = (
            rest_request(
                settings,
                "GET",
                "questionnaire_responses",
                bearer_token=user.access_token,
                params={"select": "id", "owner_id": f"eq.{user.user_id}"},
            )
            or []
        )
    except SupabaseClientError as exc:
        _handle_sb_error(exc)

    counts = {
        "draft": 0,
        "analysing": 0,
        "awaiting_client": 0,
        "in_review": 0,
        "approved_locked": 0,
    }
    readiness_scores: list[int] = []
    for row in projects:
        row_status = str(row.get("status", "draft"))
        if row_status in counts:
            counts[row_status] += 1
        score = row.get("readiness_score")
        if isinstance(score, int):
            readiness_scores.append(score)

    avg_readiness = (
        round(sum(readiness_scores) / len(readiness_scores), 1)
        if readiness_scores
        else None
    )

    return DashboardStatsResponse(
        total_projects=len(projects),
        draft_count=counts["draft"],
        analysing_count=counts["analysing"],
        awaiting_client_count=counts["awaiting_client"],
        in_review_count=counts["in_review"],
        approved_locked_count=counts["approved_locked"],
        average_readiness_score=avg_readiness,
        unread_notifications=len(notifications),
        questionnaire_responses_count=len(responses),
    )


@router.get("/projects", response_model=list[ProjectResponse])
def list_projects(
    status_filter: ProjectWorkflowStatus | None = Query(default=None, alias="status"),
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> list[ProjectResponse]:
    """List projects owned by the authenticated developer."""
    params: dict[str, str] = {
        "select": "*",
        "owner_id": f"eq.{user.user_id}",
        "order": "updated_at.desc",
    }
    if status_filter:
        params["status"] = f"eq.{status_filter}"

    try:
        rows = rest_request(
            settings,
            "GET",
            "projects",
            bearer_token=user.access_token,
            params=params,
        )
    except SupabaseClientError as exc:
        _handle_sb_error(exc)

    return [ProjectResponse(**row) for row in (rows or [])]


@router.post("/projects", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> ProjectResponse:
    """Create a new project owned by the authenticated developer."""
    body = {
        "owner_id": user.user_id,
        "title": payload.title.strip(),
        "client_name": payload.client_name.strip(),
        "client_email": payload.client_email.strip() if payload.client_email else None,
        "source_channel": payload.source_channel,
        "original_message": payload.original_message,
        "status": "draft",
    }
    try:
        rows = rest_request(
            settings,
            "POST",
            "projects",
            bearer_token=user.access_token,
            json_body=body,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        _handle_sb_error(exc)

    if not rows:
        raise HTTPException(status_code=500, detail="Project creation returned no row.")
    return ProjectResponse(**rows[0])


@router.get("/projects/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: str,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> ProjectResponse:
    """Fetch a single project owned by the caller."""
    try:
        rows = rest_request(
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
    except SupabaseClientError as exc:
        _handle_sb_error(exc)

    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return ProjectResponse(**rows[0])


@router.patch("/projects/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: str,
    payload: ProjectUpdate,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> ProjectResponse:
    """Update a project owned by the caller (including status management)."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    if "title" in updates and updates["title"] is not None:
        updates["title"] = updates["title"].strip()
    if "client_name" in updates and updates["client_name"] is not None:
        updates["client_name"] = updates["client_name"].strip()

    try:
        rows = rest_request(
            settings,
            "PATCH",
            "projects",
            bearer_token=user.access_token,
            params={
                "id": f"eq.{project_id}",
                "owner_id": f"eq.{user.user_id}",
            },
            json_body=updates,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        _handle_sb_error(exc)

    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return ProjectResponse(**rows[0])


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: str,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> None:
    """Delete a project owned by the caller."""
    try:
        rows = rest_request(
            settings,
            "DELETE",
            "projects",
            bearer_token=user.access_token,
            params={
                "id": f"eq.{project_id}",
                "owner_id": f"eq.{user.user_id}",
            },
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        _handle_sb_error(exc)

    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
