"""Developer notification routes (owner-scoped)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.schemas.projects import NotificationResponse
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(tags=["notifications"])


@router.get("/notifications", response_model=list[NotificationResponse])
def list_notifications(
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> list[NotificationResponse]:
    """List notifications for the authenticated developer."""
    try:
        rows = rest_request(
            settings,
            "GET",
            "notifications",
            bearer_token=user.access_token,
            params={
                "select": "*",
                "owner_id": f"eq.{user.user_id}",
                "order": "created_at.desc",
                "limit": "50",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return [NotificationResponse(**row) for row in (rows or [])]


@router.patch("/notifications/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: str,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> NotificationResponse:
    """Mark a notification owned by the caller as read."""
    try:
        rows = rest_request(
            settings,
            "PATCH",
            "notifications",
            bearer_token=user.access_token,
            params={
                "id": f"eq.{notification_id}",
                "owner_id": f"eq.{user.user_id}",
            },
            json_body={"is_read": True},
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    return NotificationResponse(**rows[0])
