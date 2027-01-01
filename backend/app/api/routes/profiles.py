"""Developer profile and public profile routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.schemas.projects import ProfileResponse, ProfileUpdate, PublicProfileResponse
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(tags=["profiles"])


@router.get("/profile/me", response_model=ProfileResponse)
def get_my_profile(
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> ProfileResponse:
    """Return the authenticated developer's profile."""
    try:
        rows = rest_request(
            settings,
            "GET",
            "profiles",
            bearer_token=user.access_token,
            params={"select": "*", "user_id": f"eq.{user.user_id}"},
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found.")
    return ProfileResponse(**rows[0])


@router.put("/profile/me", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdate,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> ProfileResponse:
    """Update the authenticated developer's profile."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    try:
        rows = rest_request(
            settings,
            "PATCH",
            "profiles",
            bearer_token=user.access_token,
            params={"user_id": f"eq.{user.user_id}"},
            json_body=updates,
            prefer="return=representation",
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found.")
    return ProfileResponse(**rows[0])


@router.get("/public/profiles/{handle}", response_model=PublicProfileResponse)
def get_public_profile(
    handle: str,
    settings: Settings = Depends(get_settings),
) -> PublicProfileResponse:
    """Fetch non-sensitive public profile fields for a developer with is_public = true."""
    try:
        rows = rest_request(
            settings,
            "GET",
            "profiles",
            params={
                "select": "handle,display_name,headline,bio,specialties,external_links",
                "handle": f"eq.{handle.lower().strip()}",
                "is_public": "eq.true",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Public profile not found."
        )
    return PublicProfileResponse(**rows[0])
