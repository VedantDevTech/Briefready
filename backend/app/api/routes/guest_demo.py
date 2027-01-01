"""Rate-limited Guest Demo Mode API routes (real Gemini AI + persistent Supabase-backed share links).

Guest sessions are completely isolated from registered developer accounts, projects,
profiles, and email notifications. Share tokens and owner secrets are stored only as
SHA-256 digests in isolated Supabase tables (with automatic TTL expiry).
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core.config import Settings, get_settings
from app.core.rate_limit import guest_demo_limiter
from app.schemas.analysis import AnalysisResponse
from app.schemas.questionnaire import QuestionnaireQuestionSchema, QuestionnaireSchemaOutput
from app.services.brief_sync import build_synced_draft_brief
from app.services.gemini_service import GeminiServiceError, analyse_with_gemini
from app.services.guest_store import guest_demo_store
from app.services.questionnaire_service import generate_questionnaire_with_gemini
from app.services.requirement_engine import validate_and_enrich_analysis
from app.services.supabase_client import SupabaseClientError

router = APIRouter(prefix="/demo", tags=["guest-demo"])


class GuestAnalyseRequest(BaseModel):
    original_message: str = Field(..., min_length=15, max_length=6000)


class GuestQuestionnaireRequest(BaseModel):
    project_title: str = Field(default="Project Clarification", max_length=160)
    project_category: str = Field(default="", max_length=120)
    original_message: str = Field(default="", max_length=6000)
    confirmed_requirements: list[str] = Field(default_factory=list, max_length=30)
    unresolved_requirements: list[str] = Field(default_factory=list, max_length=30)
    contradictions: list[str] = Field(default_factory=list, max_length=20)
    include_visual_preferences: bool = True


class GuestShareCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    description: str = Field(default="", max_length=600)
    questions: list[QuestionnaireQuestionSchema] = Field(..., min_length=1, max_length=40)


class GuestShareSubmitRequest(BaseModel):
    respondent_name: str = Field(default="", max_length=120)
    answers: dict[str, Any] = Field(default_factory=dict)
    skipped_question_ids: list[str] = Field(default_factory=list)
    unanswered_question_ids: list[str] = Field(default_factory=list)


class GuestSyncBriefRequest(BaseModel):
    project_title: str = Field(default="Guest Demo Project", max_length=160)
    findings: list[dict[str, Any]] = Field(default_factory=list, max_length=80)


def _enforce_guest_limit(request: Request, scope: str) -> None:
    ip = request.client.host if request.client else "unknown"
    if not guest_demo_limiter.allow(f"{scope}:{ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Guest demo limit reached. Please wait a few minutes or sign up for a free account.",
        )


def _storage_mode(settings: Settings) -> str:
    return (
        "supabase"
        if settings.supabase_url.strip() and settings.supabase_service_role_key.strip()
        else "memory"
    )


def _handle_storage_error(exc: SupabaseClientError) -> HTTPException:
    detail = exc.detail
    if "guest_demo_" in detail and ("not found" in detail.lower() or "does not exist" in detail.lower() or exc.status_code == 404):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Guest demo persistence table is not yet migrated in Supabase (apply migration 000007).",
        )
    return HTTPException(status_code=exc.status_code, detail=detail)


@router.post("/analyse", response_model=AnalysisResponse)
def guest_demo_analyse(
    payload: GuestAnalyseRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> AnalysisResponse:
    """Run real Gemini requirement analysis for a guest visitor without any DB persistence."""
    _enforce_guest_limit(request, "analyse")
    message = payload.original_message.strip()
    try:
        raw = analyse_with_gemini(settings, message)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    return validate_and_enrich_analysis(raw, message)


@router.post("/questionnaire", response_model=QuestionnaireSchemaOutput)
def guest_demo_questionnaire(
    payload: GuestQuestionnaireRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> QuestionnaireSchemaOutput:
    """Generate a real adaptive questionnaire for a guest visitor without any DB persistence."""
    _enforce_guest_limit(request, "questionnaire")
    try:
        return generate_questionnaire_with_gemini(
            settings,
            project_title=payload.project_title.strip() or "Project Clarification",
            project_category=payload.project_category.strip(),
            unresolved_requirements=payload.unresolved_requirements,
            include_visual_preferences=payload.include_visual_preferences,
            original_message=payload.original_message.strip(),
            confirmed_requirements=payload.confirmed_requirements,
            contradictions=payload.contradictions,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post("/questionnaire/share", status_code=status.HTTP_201_CREATED)
def create_guest_share_link(
    payload: GuestShareCreateRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Persist a temporary auto-expiring guest questionnaire and return share_token + owner_secret."""
    _enforce_guest_limit(request, "share")
    try:
        share_token, owner_secret, expires_at = guest_demo_store.create(
            title=payload.title.strip(),
            description=payload.description.strip(),
            questions=[q.model_dump() for q in payload.questions],
            settings=settings,
        )
    except SupabaseClientError as exc:
        raise _handle_storage_error(exc) from exc
    return {
        "share_token": share_token,
        "owner_secret": owner_secret,
        "expires_at": expires_at.isoformat(),
        "storage_mode": _storage_mode(settings),
    }


@router.get("/q/{share_token}")
def get_guest_questionnaire(
    share_token: str,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Fetch an active temporary guest questionnaire by its unguessable share token."""
    try:
        data = guest_demo_store.get_public(share_token, settings=settings)
    except SupabaseClientError as exc:
        raise _handle_storage_error(exc) from exc
    if not data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This guest demo questionnaire link is invalid, expired, or has reached its response limit.",
        )
    return data


@router.post("/q/{share_token}/submit", status_code=status.HTTP_201_CREATED)
def submit_guest_questionnaire(
    share_token: str,
    payload: GuestShareSubmitRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Submit a client response to a temporary guest demo questionnaire (no login required)."""
    _enforce_guest_limit(request, "submit")
    try:
        res = guest_demo_store.submit(
            share_token,
            respondent_name=payload.respondent_name,
            answers=payload.answers,
            skipped_question_ids=payload.skipped_question_ids,
            unanswered_question_ids=payload.unanswered_question_ids,
            settings=settings,
        )
    except SupabaseClientError as exc:
        raise _handle_storage_error(exc) from exc
    if not res:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This guest demo questionnaire link is invalid, expired, or has reached its response limit.",
        )
    return res


@router.get("/q/{share_token}/responses")
def get_guest_questionnaire_responses(
    share_token: str,
    x_demo_owner_secret: str = Header(default=""),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Only the originating guest session holding X-Demo-Owner-Secret may read submitted responses."""
    try:
        outcome, bundle = guest_demo_store.get_owner_bundle(
            share_token, x_demo_owner_secret, settings=settings
        )
    except SupabaseClientError as exc:
        raise _handle_storage_error(exc) from exc
    if outcome == "not_found":
        raise HTTPException(status_code=404, detail="Guest demo questionnaire expired or not found.")
    if outcome == "forbidden":
        raise HTTPException(status_code=403, detail="Unauthorized: invalid guest session secret.")
    return {
        "responses": (bundle or {}).get("responses") or [],
        "remaining_uses": ((bundle or {}).get("questionnaire") or {}).get("remaining_uses"),
        "storage_mode": _storage_mode(settings),
    }


@router.post("/q/{share_token}/sync-brief")
def sync_guest_brief(
    share_token: str,
    payload: GuestSyncBriefRequest,
    x_demo_owner_secret: str = Header(default=""),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Reconcile guest findings + submitted responses using the server-side brief_sync engine.

    Idempotent: calling this endpoint repeatedly rebuilds a clean deduplicated draft
    from the authoritative findings and stored responses without duplicating lines.
    """
    try:
        outcome, bundle = guest_demo_store.get_owner_bundle(
            share_token, x_demo_owner_secret, settings=settings
        )
    except SupabaseClientError as exc:
        raise _handle_storage_error(exc) from exc
    if outcome == "not_found":
        raise HTTPException(status_code=404, detail="Guest demo questionnaire expired or not found.")
    if outcome == "forbidden":
        raise HTTPException(status_code=403, detail="Unauthorized: invalid guest session secret.")

    assert bundle is not None
    questionnaire = bundle["questionnaire"]
    responses = bundle["responses"]

    draft = build_synced_draft_brief(
        project={"title": payload.project_title.strip() or questionnaire["title"]},
        findings=payload.findings,
        questionnaires=[questionnaire],
        responses=responses,
    )
    return {
        "brief": draft.model_dump(),
        "responses": responses,
        "response_count": len(responses),
    }
