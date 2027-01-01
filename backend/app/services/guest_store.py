"""Temporary, auto-expiring store for Guest Demo Mode shareable questionnaires.

Production mode uses isolated Supabase tables (`guest_demo_questionnaires` and
`guest_demo_responses`) strictly via backend `service_role`, so links survive
Azure cold starts, backend restarts, multiple devices, and separate browsers.

When Supabase service-role credentials are NOT configured (e.g. local unit tests),
it falls back to an isolated thread-safe in-memory store.

Security guarantees:
- Share tokens and owner secrets are stored ONLY as SHA-256 hex digests.
- Reading submitted responses requires the unguessable `owner_secret`, verified
  in constant time with `hmac.compare_digest`.
- Never touches registered developer projects, profiles, or auth tables.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

from app.core.config import Settings
from app.services.supabase_client import SupabaseClientError, service_rest_request

DEFAULT_DEMO_TTL_SECONDS = 24 * 60 * 60  # 24 hours for shareable demo links
DEFAULT_MAX_USES = 5


def _sha256(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _parse_iso(ts: str) -> datetime:
    normalized = ts.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def _uses_supabase(settings: Settings | None) -> bool:
    return bool(
        settings
        and settings.supabase_url.strip()
        and settings.supabase_service_role_key.strip()
    )


@dataclass
class EphemeralDemoRecord:
    id: str
    share_token_hash: str
    owner_secret_hash: str
    title: str
    description: str
    questions: list[dict[str, Any]]
    expires_at: datetime
    max_uses: int = DEFAULT_MAX_USES
    use_count: int = 0
    responses: list[dict[str, Any]] = field(default_factory=list)


class GuestDemoStore:
    def __init__(self) -> None:
        self._records: dict[str, EphemeralDemoRecord] = {}
        self._lock = threading.Lock()

    def _prune_expired_memory(self) -> None:
        now = datetime.now(timezone.utc)
        expired_keys = [k for k, v in self._records.items() if v.expires_at <= now]
        for k in expired_keys:
            del self._records[k]

    def _prune_expired_supabase(self, settings: Settings) -> None:
        try:
            service_rest_request(
                settings,
                "POST",
                "rpc/prune_expired_guest_demo_records",
                json_body={},
            )
        except SupabaseClientError:
            # Non-fatal cleanup error; read/write queries still enforce expires_at explicitly.
            pass

    def create(
        self,
        *,
        title: str,
        description: str,
        questions: list[dict[str, Any]],
        settings: Settings | None = None,
        ttl_seconds: int = DEFAULT_DEMO_TTL_SECONDS,
        max_uses: int = DEFAULT_MAX_USES,
    ) -> tuple[str, str, datetime]:
        share_token = secrets.token_urlsafe(24)
        owner_secret = secrets.token_urlsafe(24)
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
        share_hash = _sha256(share_token)
        owner_hash = _sha256(owner_secret)

        if _uses_supabase(settings):
            assert settings is not None
            self._prune_expired_supabase(settings)
            service_rest_request(
                settings,
                "POST",
                "guest_demo_questionnaires",
                json_body={
                    "share_token_hash": share_hash,
                    "owner_secret_hash": owner_hash,
                    "title": title,
                    "description": description,
                    "questions": questions,
                    "max_uses": max_uses,
                    "use_count": 0,
                    "expires_at": expires_at.isoformat(),
                },
                prefer="return=minimal",
            )
            return share_token, owner_secret, expires_at

        record = EphemeralDemoRecord(
            id=secrets.token_hex(8),
            share_token_hash=share_hash,
            owner_secret_hash=owner_hash,
            title=title,
            description=description,
            questions=questions,
            expires_at=expires_at,
            max_uses=max_uses,
        )
        with self._lock:
            self._prune_expired_memory()
            self._records[record.share_token_hash] = record
        return share_token, owner_secret, expires_at

    def get_public(
        self,
        share_token: str,
        *,
        settings: Settings | None = None,
    ) -> dict[str, Any] | None:
        if not share_token or len(share_token) < 16:
            return None
        digest = _sha256(share_token)

        if _uses_supabase(settings):
            assert settings is not None
            self._prune_expired_supabase(settings)
            rows = service_rest_request(
                settings,
                "GET",
                "guest_demo_questionnaires",
                params={
                    "share_token_hash": f"eq.{digest}",
                    "select": "id,title,description,questions,max_uses,use_count,expires_at",
                    "limit": "1",
                },
            )
            if not isinstance(rows, list) or not rows:
                return None
            rec = rows[0]
            expires_at = _parse_iso(str(rec["expires_at"]))
            if expires_at <= datetime.now(timezone.utc):
                return None
            use_count = int(rec.get("use_count", 0))
            max_uses = int(rec.get("max_uses", DEFAULT_MAX_USES))
            if use_count >= max_uses:
                return None
            return {
                "title": rec["title"],
                "description": rec.get("description", ""),
                "questions": rec.get("questions") or [],
                "expires_at": expires_at.isoformat(),
                "remaining_uses": max_uses - use_count,
            }

        with self._lock:
            self._prune_expired_memory()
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
        settings: Settings | None = None,
    ) -> dict[str, Any] | None:
        if not share_token or len(share_token) < 16:
            return None
        digest = _sha256(share_token)
        clean_name = respondent_name.strip() or "Guest Client"
        envelope = {
            "provenance": "client_answer",
            "responses": answers,
            "skipped_question_ids": skipped_question_ids,
            "unanswered_question_ids": unanswered_question_ids,
        }
        submitted_at = datetime.now(timezone.utc).isoformat()

        if _uses_supabase(settings):
            assert settings is not None
            self._prune_expired_supabase(settings)
            rows = service_rest_request(
                settings,
                "GET",
                "guest_demo_questionnaires",
                params={
                    "share_token_hash": f"eq.{digest}",
                    "select": "id,max_uses,use_count,expires_at",
                    "limit": "1",
                },
            )
            if not isinstance(rows, list) or not rows:
                return None
            rec = rows[0]
            if _parse_iso(str(rec["expires_at"])) <= datetime.now(timezone.utc):
                return None
            use_count = int(rec.get("use_count", 0))
            max_uses = int(rec.get("max_uses", DEFAULT_MAX_USES))
            if use_count >= max_uses:
                return None
            q_id = rec["id"]
            service_rest_request(
                settings,
                "POST",
                "guest_demo_responses",
                json_body={
                    "questionnaire_id": q_id,
                    "respondent_name": clean_name,
                    "answers": envelope,
                    "submitted_at": submitted_at,
                },
                prefer="return=minimal",
            )
            service_rest_request(
                settings,
                "PATCH",
                "guest_demo_questionnaires",
                params={"id": f"eq.{q_id}"},
                json_body={"use_count": use_count + 1},
                prefer="return=minimal",
            )
            return {"status": "submitted", "submitted_at": submitted_at}

        with self._lock:
            self._prune_expired_memory()
            rec = self._records.get(digest)
            if not rec or rec.use_count >= rec.max_uses:
                return None
            entry = {
                "id": secrets.token_hex(8),
                "questionnaire_id": rec.id,
                "respondent_name": clean_name,
                "answers": envelope,
                "submitted_at": submitted_at,
            }
            rec.responses.append(entry)
            rec.use_count += 1
            return {"status": "submitted", "submitted_at": submitted_at}

    def get_owner_bundle(
        self,
        share_token: str,
        owner_secret: str,
        *,
        settings: Settings | None = None,
    ) -> tuple[str, dict[str, Any] | None]:
        """Return ('ok', {questionnaire, responses}), ('not_found', None), or ('forbidden', None)."""
        if not share_token or len(share_token) < 16:
            return "not_found", None
        digest = _sha256(share_token)
        provided_hash = _sha256(owner_secret or "")

        if _uses_supabase(settings):
            assert settings is not None
            self._prune_expired_supabase(settings)
            rows = service_rest_request(
                settings,
                "GET",
                "guest_demo_questionnaires",
                params={
                    "share_token_hash": f"eq.{digest}",
                    "select": "id,owner_secret_hash,title,description,questions,expires_at,max_uses,use_count",
                    "limit": "1",
                },
            )
            if not isinstance(rows, list) or not rows:
                return "not_found", None
            rec = rows[0]
            if _parse_iso(str(rec["expires_at"])) <= datetime.now(timezone.utc):
                return "not_found", None
            if not owner_secret or not hmac.compare_digest(str(rec["owner_secret_hash"]), provided_hash):
                return "forbidden", None
            resp_rows = service_rest_request(
                settings,
                "GET",
                "guest_demo_responses",
                params={
                    "questionnaire_id": f"eq.{rec['id']}",
                    "select": "id,questionnaire_id,respondent_name,answers,submitted_at",
                    "order": "submitted_at.asc",
                },
            )
            return "ok", {
                "questionnaire": {
                    "id": rec["id"],
                    "title": rec["title"],
                    "description": rec.get("description", ""),
                    "questions": rec.get("questions") or [],
                    "expires_at": rec["expires_at"],
                    "remaining_uses": max(0, int(rec.get("max_uses", DEFAULT_MAX_USES)) - int(rec.get("use_count", 0))),
                },
                "responses": resp_rows if isinstance(resp_rows, list) else [],
            }

        with self._lock:
            self._prune_expired_memory()
            rec = self._records.get(digest)
            if not rec:
                return "not_found", None
            if not owner_secret or not hmac.compare_digest(rec.owner_secret_hash, provided_hash):
                return "forbidden", None
            return "ok", {
                "questionnaire": {
                    "id": rec.id,
                    "title": rec.title,
                    "description": rec.description,
                    "questions": rec.questions,
                    "expires_at": rec.expires_at.isoformat(),
                    "remaining_uses": max(0, rec.max_uses - rec.use_count),
                },
                "responses": list(rec.responses),
            }

    def get_responses_for_owner(
        self,
        share_token: str,
        owner_secret: str,
        *,
        settings: Settings | None = None,
    ) -> tuple[str, list[dict[str, Any]] | None]:
        outcome, bundle = self.get_owner_bundle(share_token, owner_secret, settings=settings)
        if outcome != "ok" or not bundle:
            return outcome, None
        return "ok", bundle["responses"]

    def clear(self) -> None:
        with self._lock:
            self._records.clear()


guest_demo_store = GuestDemoStore()
