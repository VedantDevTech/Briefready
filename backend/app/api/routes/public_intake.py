"""Public developer profile (/p/:username) and unauthenticated client enquiry routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import Settings, get_settings
from app.core.rate_limit import public_enquiry_limiter
from app.schemas.public_profile import (
    ExtendedPublicProfileResponse,
    PublicEnquirySubmitRequest,
    PublicEnquirySubmitResponse,
)
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(prefix="/public/p", tags=["public-portal"])


@router.get("/{username}", response_model=ExtendedPublicProfileResponse)
def get_public_portal_profile(
    username: str,
    settings: Settings = Depends(get_settings),
) -> ExtendedPublicProfileResponse:
    """Return ONLY non-sensitive published fields for a developer profile slug."""
    slug = username.strip().lower()
    try:
        rows = rest_request(
            settings,
            "GET",
            "profiles",
            params={
                "select": (
                    "handle,display_name,headline,bio,avatar_url,"
                    "specialties,services,portfolio_url,social_links,contact_methods"
                ),
                "handle": f"eq.{slug}",
                "is_public": "eq.true",
            },
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Public developer profile not found or is currently private.",
        )
    return ExtendedPublicProfileResponse(**rows[0])


@router.post(
    "/{username}/enquiries",
    response_model=PublicEnquirySubmitResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_public_enquiry(
    username: str,
    payload: PublicEnquirySubmitRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> PublicEnquirySubmitResponse:
    """Submit a client project enquiry to a public developer profile without registration.

    Applies honeypot spam filtering, server-side Pydantic validation, and per-IP
    sliding-window rate limiting.
    """
    # Honeypot check
    if payload.website.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid enquiry submission.",
        )

    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"{client_ip}:{username.strip().lower()}"
    if not public_enquiry_limiter.allow(rate_key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many enquiries submitted recently. Please wait a few minutes and try again.",
        )

    slug = username.strip().lower()
    sections = [payload.project_description.strip()]
    if payload.budget_range.strip():
        sections.append(f"\nBudget range (client stated): {payload.budget_range.strip()}")
    if payload.timeline.strip():
        sections.append(f"Target timeline (client stated): {payload.timeline.strip()}")
    if payload.reference_urls:
        sections.append("Reference links:\n" + "\n".join(f"- {u}" for u in payload.reference_urls))
    compiled_message = "\n".join(sections)

    try:
        project_id = rest_request(
            settings,
            "POST",
            "rpc/submit_public_enquiry",
            json_body={
                "p_handle": slug,
                "p_client_name": payload.client_name.strip(),
                "p_client_email": payload.client_email.strip(),
                "p_project_title": payload.project_title.strip(),
                "p_original_message": compiled_message,
            },
        )
    except SupabaseClientError as exc:
        mapped = 404 if exc.status_code == 404 or "not found" in exc.detail.lower() else exc.status_code
        raise HTTPException(status_code=mapped, detail=exc.detail) from exc

    return PublicEnquirySubmitResponse(enquiry_id=str(project_id))
