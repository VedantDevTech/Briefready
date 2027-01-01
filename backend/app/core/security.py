"""Security utilities: bearer JWT verification and expiring token hashing."""

from __future__ import annotations

import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings
from app.services.supabase_client import SupabaseClientError, get_user_from_jwt

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified Supabase user extracted from bearer JWT."""

    user_id: str
    email: str | None
    access_token: str


def generate_access_token(ttl_hours: int | None = None) -> tuple[str, str, datetime]:
    """Generate a cryptographically secure token, its SHA-256 hex hash, and expiry timestamp.

    Returns:
        (raw_token, token_hash_hex, expires_at_utc)
    """
    settings = get_settings()
    hours = ttl_hours if ttl_hours is not None else settings.questionnaire_token_ttl_hours
    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_access_token(raw_token)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=hours)
    return raw_token, token_hash, expires_at


def hash_access_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest for a raw questionnaire access token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def require_authenticated_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    """Verify the caller's Supabase bearer JWT. Fails closed on missing/invalid tokens."""
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured on the backend. Set SUPABASE_URL and SUPABASE_ANON_KEY.",
        )

    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    try:
        user_data = get_user_from_jwt(settings, token)
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    user_id = user_data.get("id")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token payload.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return AuthenticatedUser(
        user_id=str(user_id),
        email=user_data.get("email"),
        access_token=token,
    )
