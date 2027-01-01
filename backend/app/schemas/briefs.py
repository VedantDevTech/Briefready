"""Pydantic schemas for editable project briefs, ScopeLock, ScopeDiff, approvals, and emails."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

BriefStatus = Literal["draft", "in_review", "approved", "superseded"]
ApprovalDecision = Literal["approved", "changes_requested"]
EmailTemplateType = Literal[
    "questionnaire_invitation",
    "response_submitted",
    "clarification_request",
    "brief_approval",
]
EmailDeliveryStatus = Literal["not_configured", "sent", "failed"]


class DeliverableCheckItem(BaseModel):
    """Interactive deliverable checklist item inside a project brief."""

    id: str
    title: str = Field(..., min_length=1, max_length=240)
    completed: bool = False
    confirmed: bool = True
    provenance: Literal["client_message", "client_answer", "ai_suggestion", "developer_edit"] = "developer_edit"


class BriefContent(BaseModel):
    """Structured sections of an editable project brief."""

    confirmed_scope: str = ""
    features: list[str] = Field(default_factory=list)
    design_preferences: str = ""
    budget: str = ""
    deadline: str = ""
    responsibilities: str = ""
    unresolved_decisions: list[str] = Field(default_factory=list)


class BriefVersionCreate(BaseModel):
    """Payload to create a new draft brief version (never overwrites locked approved versions)."""

    summary: str = Field(default="", max_length=1000)
    content: BriefContent = Field(default_factory=BriefContent)
    deliverables: list[DeliverableCheckItem] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)


class BriefVersionUpdate(BaseModel):
    """Payload to edit an UNLOCKED draft brief version."""

    summary: str | None = Field(default=None, max_length=1000)
    content: BriefContent | None = None
    deliverables: list[DeliverableCheckItem] | None = None
    acceptance_criteria: list[str] | None = None
    status: Literal["draft", "in_review"] | None = None


class BriefVersionResponse(BaseModel):
    """Stored brief version record."""

    id: str
    project_id: str
    owner_id: str
    version_number: int
    summary: str = ""
    content: dict[str, Any] = Field(default_factory=dict)
    deliverables: list[dict[str, Any]] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    status: BriefStatus = "draft"
    is_locked: bool = False
    locked_at: datetime | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class BriefTokenCreate(BaseModel):
    ttl_hours: int = Field(default=168, ge=1, le=720)


class BriefTokenResponse(BaseModel):
    id: str
    brief_version_id: str
    project_id: str
    access_token: str
    expires_at: datetime


class ClientDecisionRequest(BaseModel):
    approver_name: str = Field(..., min_length=2, max_length=120)
    approver_email: str = Field(..., min_length=5, max_length=254)
    decision: ApprovalDecision
    comments: str = Field(default="", max_length=2000)


class DiffChangeItem(BaseModel):
    """Single added, removed, or modified entry reported by ScopeDiff."""

    section: str
    change_type: Literal["added", "removed", "modified"]
    before: str | None = None
    after: str | None = None


class ScopeDiffResponse(BaseModel):
    """Structured ScopeDiff comparison between two brief versions."""

    from_version: int
    to_version: int
    changes: list[DiffChangeItem] = Field(default_factory=list)
    impact_flags: list[str] = Field(default_factory=list)
    disclaimer: str = (
        "Impact flags highlight areas requiring developer review only. "
        "No automated cost or timeline estimates are invented."
    )


class EmailNotificationRequest(BaseModel):
    """Request to dispatch a transactional email notification server-side."""

    recipient_email: str = Field(..., min_length=5, max_length=254)
    template: EmailTemplateType
    subject: str = Field(..., min_length=2, max_length=160)
    body_text: str = Field(..., min_length=5, max_length=8000)
    action_url: str | None = None


class EmailDeliveryResult(BaseModel):
    """Truthful delivery state returned by the modular email service."""

    status: EmailDeliveryStatus
    provider: str
    message_id: str | None = None
    detail: str
