"""Stateless, rate-limited Guest Demo Mode API routes (real Gemini AI, zero DB persistence)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core.config import Settings, get_settings
from app.core.rate_limit import guest_demo_limiter
from app.schemas.analysis import AnalysisResponse
from app.schemas.questionnaire import QuestionnaireSchemaOutput
from app.services.gemini_service import GeminiServiceError, analyse_with_gemini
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
