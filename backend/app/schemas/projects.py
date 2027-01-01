"""Pydantic schemas for Phase 2 persistence: profiles, projects, stats, tokens, notifications."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

ProjectSourceChannel = Literal["whatsapp", "email", "public_profile", "other"]
ProjectWorkflowStatus = Literal[
    "draft",
    "analysing",
    "awaiting_client",
    "in_review",
    "approved_locked",
]


class ProjectCreate(BaseModel):
    """Payload to create a new project."""

    title: str = Field(..., min_length=2, max_length=160)
    client_name: str = Field(default="", max_length=120)
    client_email: str | None = Field(default=None, max_length=254)
    source_channel: ProjectSourceChannel = "other"
    original_message: str = Field(default="", max_length=20000)


class ProjectUpdate(BaseModel):
    """Payload to update an existing project owned by the caller."""

    title: str | None = Field(default=None, min_length=2, max_length=160)
    client_name: str | None = Field(default=None, max_length=120)
    client_email: str | None = Field(default=None, max_length=254)
    source_channel: ProjectSourceChannel | None = None
    original_message: str | None = Field(default=None, max_length=20000)
    status: ProjectWorkflowStatus | None = None


class ProjectResponse(BaseModel):
    """Project row returned to its owner."""

    id: str
    owner_id: str
    title: str
    client_name: str = ""
    client_email: str | None = None
    source_channel: ProjectSourceChannel = "other"
    original_message: str = ""
    status: ProjectWorkflowStatus = "draft"
    readiness_score: int | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class DashboardStatsResponse(BaseModel):
    """Aggregated workspace statistics computed strictly from stored rows."""

    total_projects: int
    draft_count: int
    analysing_count: int
    awaiting_client_count: int
    in_review_count: int
    approved_locked_count: int
    average_readiness_score: float | None = None
    unread_notifications: int
    questionnaire_responses_count: int


class ExternalLink(BaseModel):
    label: str = Field(..., min_length=1, max_length=60)
    url: str = Field(..., min_length=1, max_length=300)


class ProfileUpdate(BaseModel):
    handle: str | None = Field(default=None, min_length=3, max_length=50, pattern=r"^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$")
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    headline: str | None = Field(default=None, max_length=160)
    bio: str | None = Field(default=None, max_length=1500)
    specialties: list[str] | None = None
    external_links: list[ExternalLink] | None = None
    is_public: bool | None = None


class ProfileResponse(BaseModel):
    user_id: str
    handle: str
    display_name: str
    headline: str = ""
    bio: str = ""
    specialties: list[str] = Field(default_factory=list)
    external_links: list[dict[str, Any]] = Field(default_factory=list)
    is_public: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PublicProfileResponse(BaseModel):
    """Non-sensitive fields safe to expose on public developer profiles."""

    handle: str
    display_name: str
    headline: str = ""
    bio: str = ""
    specialties: list[str] = Field(default_factory=list)
    external_links: list[dict[str, Any]] = Field(default_factory=list)


class QuestionnaireTokenCreate(BaseModel):
    """Request to mint a new expiring client access token."""

    ttl_hours: int = Field(default=168, ge=1, le=720)
    max_uses: int = Field(default=1, ge=1, le=10)


class QuestionnaireTokenResponse(BaseModel):
    """Returned ONCE when creating a token. Only the SHA-256 hash is stored."""

    id: str
    questionnaire_id: str
    project_id: str
    access_token: str
    expires_at: datetime
    max_uses: int


class NotificationResponse(BaseModel):
    id: str
    owner_id: str
    project_id: str | None = None
    type: str
    title: str
    message: str = ""
    is_read: bool = False
    created_at: datetime | None = None
