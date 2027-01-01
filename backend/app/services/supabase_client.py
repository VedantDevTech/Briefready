"""Lightweight Supabase Auth & PostgREST HTTP client.

Uses the caller's own bearer JWT for developer-scoped requests so PostgreSQL
Row-Level Security (RLS) is always enforced. Keeps service-role credentials
strictly server-side and never returns them to clients.
"""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import Settings


class SupabaseClientError(Exception):
    """Raised when a Supabase Auth or PostgREST call fails."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _base_url(settings: Settings) -> str:
    return settings.supabase_url.rstrip("/")


def _ensure_configured(settings: Settings) -> None:
    if not settings.supabase_configured:
        raise SupabaseClientError(
            503,
            "Supabase is not configured on the backend. Set SUPABASE_URL and SUPABASE_ANON_KEY.",
        )


def _headers(settings: Settings, bearer_token: str | None = None, *, prefer: str | None = None) -> dict[str, str]:
    headers: dict[str, str] = {
        "apikey": settings.supabase_anon_key,
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    if bearer_token:
        headers["Authorization"] = f"Bearer {bearer_token}"
    if prefer:
        headers["Prefer"] = prefer
    return headers


def get_user_from_jwt(settings: Settings, access_token: str) -> dict[str, Any]:
    """Validate a Supabase access token against /auth/v1/user."""
    _ensure_configured(settings)
    url = f"{_base_url(settings)}/auth/v1/user"
    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(url, headers=_headers(settings, bearer_token=access_token))
    except httpx.HTTPError as exc:
        raise SupabaseClientError(502, f"Unable to reach Supabase Auth: {exc}") from exc

    if response.status_code != 200:
        raise SupabaseClientError(401, "Invalid or expired authentication token.")
    return response.json()


def rest_request(
    settings: Settings,
    method: str,
    path: str,
    *,
    bearer_token: str | None = None,
    params: dict[str, str] | None = None,
    json_body: Any = None,
    prefer: str | None = None,
) -> Any:
    """Execute a PostgREST request scoped by the caller's JWT (RLS enforced)."""
    _ensure_configured(settings)
    url = f"{_base_url(settings)}/rest/v1/{path.lstrip('/')}"
    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.request(
                method=method,
                url=url,
                headers=_headers(settings, bearer_token=bearer_token, prefer=prefer),
                params=params,
                json=json_body,
            )
    except httpx.HTTPError as exc:
        raise SupabaseClientError(502, f"Unable to reach Supabase database API: {exc}") from exc

    if response.status_code >= 400:
        detail = "Database request failed."
        try:
            err_payload = response.json()
            if isinstance(err_payload, dict) and err_payload.get("message"):
                detail = str(err_payload["message"])
        except ValueError:
            pass
        mapped_status = 400 if response.status_code == 400 else response.status_code
        raise SupabaseClientError(mapped_status, detail)

    if response.status_code == 204 or not response.content:
        return None
    return response.json()


def service_rest_request(
    settings: Settings,
    method: str,
    path: str,
    *,
    params: dict[str, str] | None = None,
    json_body: Any = None,
    prefer: str | None = None,
) -> Any:
    """Execute a privileged PostgREST/RPC call strictly server-side using SUPABASE_SERVICE_ROLE_KEY.

    Used only for backend-verified operations (such as HMAC-signed public AI intake submission).
    """
    service_key = settings.supabase_service_role_key.strip()
    if not settings.supabase_url.strip() or not service_key:
        raise SupabaseClientError(
            503,
            "SUPABASE_SERVICE_ROLE_KEY is not configured on the backend.",
        )
    headers: dict[str, str] = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer
    url = f"{_base_url(settings)}/rest/v1/{path.lstrip('/')}"
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.request(
                method=method,
                url=url,
                headers=headers,
                params=params,
                json=json_body,
            )
    except httpx.HTTPError as exc:
        raise SupabaseClientError(502, f"Unable to reach Supabase database API: {exc}") from exc

    if response.status_code >= 400:
        detail = "Privileged database request failed."
        try:
            err_payload = response.json()
            if isinstance(err_payload, dict) and err_payload.get("message"):
                detail = str(err_payload["message"])
        except ValueError:
            pass
        raise SupabaseClientError(response.status_code, detail)

    if response.status_code == 204 or not response.content:
        return None
    return response.json()
