"""Pydantic schemas for public developer profiles (/p/:username) and client enquiries."""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

_SAFE_URL_RE = re.compile(r"^https?://[^\s]+$", re.IGNORECASE)
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ContactMethod(BaseModel):
    """External contact channel configured by the developer."""

    type: Literal["email", "whatsapp", "linkedin", "calendly", "website", "other"] = "email"
    label: str = Field(..., min_length=1, max_length=60)
    value: str = Field(..., min_length=1, max_length=300)


class SocialLink(BaseModel):
    label: str = Field(..., min_length=1, max_length=60)
    url: str = Field(..., min_length=1, max_length=300)

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        trimmed = value.strip()
        if not _SAFE_URL_RE.match(trimmed):
            raise ValueError("URL must start with http:// or https://")
        return trimmed


class ExtendedPublicProfileResponse(BaseModel):
    """Privacy-safe public profile payload exposed at /p/:username."""

    handle: str
    display_name: str
    headline: str = ""
    bio: str = ""
    avatar_url: str = ""
    specialties: list[str] = Field(default_factory=list)
    services: list[str] = Field(default_factory=list)
    portfolio_url: str = ""
    social_links: list[SocialLink] = Field(default_factory=list)
    contact_methods: list[ContactMethod] = Field(default_factory=list)


class PublicEnquirySubmitRequest(BaseModel):
    """Client project requirement enquiry submitted without registration."""

    client_name: str = Field(..., min_length=2, max_length=120)
    client_email: str = Field(..., min_length=5, max_length=254)
    project_title: str = Field(..., min_length=3, max_length=160)
    project_description: str = Field(..., min_length=20, max_length=15000)
    budget_range: str = Field(default="", max_length=120)
    timeline: str = Field(default="", max_length=120)
    reference_urls: list[str] = Field(default_factory=list, max_length=10)
    # Honeypot field for bot/spam filtering (must stay empty)
    website: str = Field(default="", max_length=200)

    @field_validator("client_email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        trimmed = value.strip()
        if not _EMAIL_RE.match(trimmed):
            raise ValueError("Enter a valid email address.")
        return trimmed

    @field_validator("reference_urls")
    @classmethod
    def validate_reference_urls(cls, urls: list[str]) -> list[str]:
        cleaned: list[str] = []
        for raw in urls:
            trimmed = raw.strip()
            if not trimmed:
                continue
            if not _SAFE_URL_RE.match(trimmed):
                raise ValueError(f"Reference URL must start with http:// or https://: {trimmed}")
            cleaned.append(trimmed)
        return cleaned


class PublicEnquirySubmitResponse(BaseModel):
    """Confirmation returned to the unauthenticated client after submission."""

    enquiry_id: str
    status: Literal["received"] = "received"
    message: str = "Your project enquiry has been delivered to the developer."
