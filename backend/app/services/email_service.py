"""Modular server-side email notification service supporting Resend and Brevo.

Always reports truthful delivery states ('sent', 'failed', or 'not_configured').
Never raises or blocks database submissions when email delivery fails.
"""

from __future__ import annotations

import httpx

from app.core.config import Settings
from app.schemas.briefs import EmailDeliveryResult, EmailNotificationRequest


def send_email_notification(
    settings: Settings,
    request: EmailNotificationRequest,
) -> EmailDeliveryResult:
    """Dispatch a transactional email via Resend or Brevo without faking delivery."""
    provider = settings.email_provider.strip().lower() or "resend"
    full_text = request.body_text.strip()
    if request.action_url:
        full_text = f"{full_text}\n\nOpen link: {request.action_url}"

    if provider == "brevo":
        api_key = settings.brevo_api_key.strip()
        if not api_key:
            return EmailDeliveryResult(
                status="not_configured",
                provider="brevo",
                detail="BREVO_API_KEY is not configured. Email was not sent.",
            )
        try:
            with httpx.Client(timeout=10.0) as client:
                resp = client.post(
                    "https://api.brevo.com/v3/smtp/email",
                    headers={
                        "api-key": api_key,
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                    },
                    json={
                        "sender": {"email": settings.notification_from_email, "name": "BriefReady"},
                        "to": [{"email": request.recipient_email}],
                        "subject": request.subject,
                        "textContent": full_text,
                    },
                )
        except httpx.HTTPError as exc:
            return EmailDeliveryResult(
                status="failed",
                provider="brevo",
                detail=f"Network error contacting Brevo: {exc}",
            )

        if resp.status_code >= 400:
            return EmailDeliveryResult(
                status="failed",
                provider="brevo",
                detail=f"Brevo rejected email request with status {resp.status_code}.",
            )
        msg_id = None
        try:
            msg_id = resp.json().get("messageId")
        except ValueError:
            pass
        return EmailDeliveryResult(
            status="sent",
            provider="brevo",
            message_id=str(msg_id) if msg_id else None,
            detail="Email accepted by Brevo.",
        )

    # Default: Resend
    api_key = settings.resend_api_key.strip()
    if not api_key:
        return EmailDeliveryResult(
            status="not_configured",
            provider="resend",
            detail="RESEND_API_KEY is not configured. Email was not sent.",
        )
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": f"BriefReady <{settings.notification_from_email}>",
                    "to": [request.recipient_email],
                    "subject": request.subject,
                    "text": full_text,
                },
            )
    except httpx.HTTPError as exc:
        return EmailDeliveryResult(
            status="failed",
            provider="resend",
            detail=f"Network error contacting Resend: {exc}",
        )

    if resp.status_code >= 400:
        return EmailDeliveryResult(
            status="failed",
            provider="resend",
            detail=f"Resend rejected email request with status {resp.status_code}.",
        )
    msg_id = None
    try:
        msg_id = resp.json().get("id")
    except ValueError:
        pass
    return EmailDeliveryResult(
        status="sent",
        provider="resend",
        message_id=str(msg_id) if msg_id else None,
        detail="Email accepted by Resend.",
    )
