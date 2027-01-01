"""Thread-safe, auto-expiring in-memory store for temporary Guest Demo questionnaires.

Never touches Supabase or registered user data. Tokens are stored ONLY as SHA-256
hex digests. Owner read access requires a separate unguessable owner_secret verified
in constant time via hmac.compare_digest.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

DEFAULT_DEMO_TTL_SECONDS = 2 * 60 * 60  # 2 hours


def _sha256(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


@dataclass
class EphemeralDemoRecord:
    share_token_hash: str
    owner_secret_hash: str
    title: str
    description: str
    questions: list[dict[str, Any]]
    expires_at: datetime
    max_uses: int = 3
    use_count: int = 0
    responses: list[dict[str, Any]] = field(default_factory=list)


class GuestDemoStore:
    def __init__(self) -> None:
        self._records: dict[str, EphemeralDemoRecord] = {}
        self._lock = threading.Lock()

    def _prune_expired(self) -> None:
        now = datetime.now(timezone.utc)
        expired_keys = [k for k, v in self._records.items() if v.expires_at <= now]
        for k in expired_keys:
            del self._records[k]

    def create(
        self,
        *,
        title: str,
        description: str,
        questions: list[dict[str, Any]],
        ttl_seconds: int = DEFAULT_DEMO_TTL_SECONDS,
    ) -> tuple[str, str, datetime]:
        share_token = secrets.token_urlsafe(24)
        owner_secret = secrets.token_urlsafe(24)
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
        record = EphemeralDemoRecord(
            share_token_hash=_sha256(share_token),
            owner_secret_hash=_sha256(owner_secret),
            title=title,
            description=description,
            questions=questions,
            expires_at=expires_at,
        )
        with self._lock:
            self._prune_expired()
            self._records[record.share_token_hash] = record
        return share_token, owner_secret, expires_at

    def get_public(self, share_token: str) -> dict[str, Any] | None:
        if not share_token or len(share_token) < 16:
            return None
        digest = _sha256(share_token)
        with self._lock:
            self._prune_expired()
            rec = self._records.get(digest)
            if not rec or rec.use_count >= rec.max_uses:
                return None
            return {
                "title": rec.title,
                "description": rec.description,
                "questions": rec.questions,
                "expires_at": rec.expires_at.isoformat(),
                "remaining_uses": rec.max_uses - rec.use_count,
            }

    def submit(
        self,
        share_token: str,
        *,
        respondent_name: str,
        answers: dict[str, Any],
        skipped_question_ids: list[str],
        unanswered_question_ids: list[str],
    ) -> dict[str, Any] | None:
        if not share_token or len(share_token) < 16:
            return None
        digest = _sha256(share_token)
        with self._lock:
            self._prune_expired()
            rec = self._records.get(digest)
            if not rec or rec.use_count >= rec.max_uses:
                return None
            entry = {
                "respondent_name": respondent_name.strip() or "Guest Client",
                "answers": {
                    "provenance": "client_answer",
                    "responses": answers,
                    "skipped_question_ids": skipped_question_ids,
                    "unanswered_question_ids": unanswered_question_ids,
                },
                "submitted_at": datetime.now(timezone.utc).isoformat(),
            }
            rec.responses.append(entry)
            rec.use_count += 1
            return {"status": "submitted", "submitted_at": entry["submitted_at"]}

    def get_responses_for_owner(
        self,
        share_token: str,
        owner_secret: str,
    ) -> tuple[str, list[dict[str, Any]] | None]:
        """Return ('ok', responses), ('not_found', None), or ('forbidden', None)."""
        if not share_token or len(share_token) < 16:
            return "not_found", None
        digest = _sha256(share_token)
        with self._lock:
            self._prune_expired()
            rec = self._records.get(digest)
            if not rec:
                return "not_found", None
            provided_hash = _sha256(owner_secret or "")
            if not owner_secret or not hmac.compare_digest(rec.owner_secret_hash, provided_hash):
                return "forbidden", None
            return "ok", list(rec.responses)

    def clear(self) -> None:
        with self._lock:
            self._records.clear()


guest_demo_store = GuestDemoStore()
