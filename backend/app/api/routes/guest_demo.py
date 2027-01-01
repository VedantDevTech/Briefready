"""Stateless, rate-limited Guest Demo Mode API routes (real Gemini AI + ephemeral share links)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core.config import Settings, get_settings
from app.core.rate_limit import guest_demo_limiter
from app.schemas.analysis import AnalysisResponse
from app.schemas.questionnaire import QuestionnaireQuestionSchema, QuestionnaireSchemaOutput
from app.services.gemini_service import GeminiServiceError, analyse_with_gemini
from app.services.guest_store import guest_demo_store
from app.services.questionnaire_service import generate_questionnaire_with_gemini
from app.services.requirement_engine import validate_and_enrich_analysis

router = APIRouter(prefix="/demo", tags=["guest-demo"])


class GuestAnalyseRequest(BaseModel):
    original_message: str = Field(..., min_length=15, max_length=6000)


class GuestQuestionnaireRequest(BaseModel):
    project_title: str = Field(default="Guest Demo Project", max_length=160)
    project_category: str = Field(default="Web / Software Project", max_length=120)
    unresolved_requirements: list[str] = Field(default_factory=list, max_length=25)
    include_visual_preferences: bool = True


class GuestShareCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    description: str = Field(default="", max_length=600)
    questions: list[QuestionnaireQuestionSchema] = Field(..., min_length=1, max_length=25)


class GuestShareSubmitRequest(BaseModel):
    respondent_name: str = Field(default="", max_length=120)
    answers: dict[str, Any] = Field(default_factory=dict)
    skipped_question_ids: list[str] = Field(default_factory=list)
    unanswered_question_ids: list[str] = Field(default_factory=list)


def _enforce_guest_limit(request: Request, scope: str) -> None:
    ip = request.client.host if request.client else "unknown"
    if not guest_demo_limiter.allow(f"{scope}:{ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Guest demo limit reached. Please wait a few minutes or sign up for a free account.",
        )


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
            project_title=payload.project_title.strip() or "Guest Demo Project",
            project_category=payload.project_category.strip() or "Web / Software Project",
            unresolved_requirements=payload.unresolved_requirements,
            include_visual_preferences=payload.include_visual_preferences,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.post("/questionnaire/share", status_code=status.HTTP_201_CREATED)
def create_guest_share_link(
    payload: GuestShareCreateRequest,
    request: Request,
) -> dict[str, Any]:
    """Store a temporary auto-expiring guest questionnaire and return share_token + owner_secret."""
    _enforce_guest_limit(request, "share")
    share_token, owner_secret, expires_at = guest_demo_store.create(
        title=payload.title.strip(),
        description=payload.description.strip(),
        questions=[q.model_dump() for q in payload.questions],
    )
    return {
        "share_token": share_token,
        "owner_secret": owner_secret,
        "expires_at": expires_at.isoformat(),
    }


@router.get("/q/{share_token}")
def get_guest_questionnaire(share_token: str) -> dict[str, Any]:
    """Fetch an active ephemeral guest questionnaire by its unguessable share token."""
    data = guest_demo_store.get_public(share_token)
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
) -> dict[str, Any]:
    """Submit a client response to an ephemeral guest demo questionnaire (no login required)."""
    _enforce_guest_limit(request, "submit")
    res = guest_demo_store.submit(
        share_token,
        respondent_name=payload.respondent_name,
        answers=payload.answers,
        skipped_question_ids=payload.skipped_question_ids,
        unanswered_question_ids=payload.unanswered_question_ids,
    )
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
) -> dict[str, Any]:
    """Only the originating guest tab holding X-Demo-Owner-Secret may read submitted responses."""
    outcome, responses = guest_demo_store.get_responses_for_owner(share_token, x_demo_owner_secret)
    if outcome == "not_found":
        raise HTTPException(status_code=404, detail="Guest demo questionnaire expired or not found.")
    if outcome == "forbidden":
        raise HTTPException(status_code=403, detail="Unauthorized: invalid guest session secret.")
    return {"responses": responses or []}
