"""Client-initiated AI intake routes with HMAC-signed analysis bundles & anti-tampering protection."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core.config import Settings, get_settings
from app.core.rate_limit import public_ai_limiter, public_enquiry_limiter
from app.core.security import sign_intake_bundle, verify_intake_bundle
from app.schemas.briefs import EmailNotificationRequest
from app.schemas.questionnaire import QuestionnaireQuestionSchema
from app.services.brief_sync import build_synced_draft_brief
from app.services.email_service import send_email_notification
from app.services.gemini_service import GeminiServiceError, analyse_with_gemini
from app.services.questionnaire_service import generate_questionnaire_with_gemini
from app.services.requirement_engine import validate_and_enrich_analysis
from app.services.supabase_client import (
    SupabaseClientError,
    rest_request,
    service_rest_request,
)

router = APIRouter(prefix="/public/p", tags=["client-intake-ai"])


class PublicAiAnalyseRequest(BaseModel):
    project_title: str = Field(..., min_length=3, max_length=160)
    project_description: str = Field(..., min_length=15, max_length=15000)
    include_visual_preferences: bool = True
    website: str = Field(default="", max_length=200)


class PublicAiCompleteRequest(BaseModel):
    idempotency_key: str = Field(..., min_length=8, max_length=120)
    client_name: str = Field(..., min_length=2, max_length=120)
    client_email: str = Field(..., min_length=5, max_length=254)
    project_title: str = Field(..., min_length=3, max_length=160)
    original_message: str = Field(..., min_length=15, max_length=15000)
    readiness_score: int = Field(..., ge=0, le=100)
    findings: list[dict[str, Any]] = Field(default_factory=list)
    questionnaire_title: str = Field(default="Client Intake Questionnaire", max_length=160)
    questionnaire_description: str = Field(default="", max_length=600)
    questions: list[QuestionnaireQuestionSchema] = Field(default_factory=list)
    intake_signature: str = Field(..., min_length=32, max_length=128)
    answers: dict[str, Any] = Field(default_factory=dict)
    skipped_question_ids: list[str] = Field(default_factory=list)
    unanswered_question_ids: list[str] = Field(default_factory=list)
    website: str = Field(default="", max_length=200)


def _check_honeypot(website: str) -> None:
    if website.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid submission.")


def _check_public_profile(settings: Settings, username: str) -> None:
    slug = username.strip().lower()
    try:
        rows = rest_request(
            settings,
            "GET",
            "profiles",
            params={"select": "handle", "handle": f"eq.{slug}", "is_public": "eq.true"},
        )
    except SupabaseClientError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Public developer profile not found or currently private.",
        )


def _canonical_bundle(
    *,
    username: str,
    original_message: str,
    readiness_score: int,
    findings: list[dict[str, Any]],
    questionnaire_title: str,
    questions: list[dict[str, Any]],
) -> dict[str, object]:
    return {
        "username": username.strip().lower(),
        "original_message": original_message.strip(),
        "readiness_score": readiness_score,
        "findings": findings,
        "questionnaire_title": questionnaire_title,
        "questions": questions,
    }


@router.post("/{username}/analyse-and-generate")
def public_analyse_and_generate(
    username: str,
    payload: PublicAiAnalyseRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Analyse an unauthenticated client request with Gemini and return a server-signed questionnaire."""
    _check_honeypot(payload.website)
    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"ai:{client_ip}:{username.strip().lower()}"
    if not public_ai_limiter.allow(rate_key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many AI questionnaire requests. Please wait a few minutes and try again.",
        )

    _check_public_profile(settings, username)

    description = payload.project_description.strip()
    try:
        raw_analysis = analyse_with_gemini(settings, description)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    analysis = validate_and_enrich_analysis(raw_analysis, description)
    unresolved = [
        f"[{item.category}] {item.statement}"
        for item in (analysis.unclear_requirements + analysis.missing_requirements)
    ]

    try:
        questionnaire = generate_questionnaire_with_gemini(
            settings,
            project_title=payload.project_title.strip(),
            project_category=analysis.project_category,
            unresolved_requirements=unresolved,
            include_visual_preferences=payload.include_visual_preferences,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    findings_payload = [
        {
            "category": f.category,
            "statement": f.statement,
            "status": f.status,
            "provenance": f.provenance,
            "evidence": [e.model_dump() for e in f.evidence],
            "to_be_confirmed": f.to_be_confirmed,
            "rationale": f.scope_guard_note,
        }
        for f in (
            analysis.confirmed_requirements
            + analysis.unclear_requirements
            + analysis.missing_requirements
        )
    ]
    questions_payload = [q.model_dump() for q in questionnaire.questions]

    signature = sign_intake_bundle(
        settings,
        _canonical_bundle(
            username=username,
            original_message=description,
            readiness_score=analysis.readiness.score,
            findings=findings_payload,
            questionnaire_title=questionnaire.title,
            questions=questions_payload,
        ),
    )

    return {
        "detected_language": analysis.detected_language,
        "project_category": analysis.project_category,
        "project_objective": analysis.project_objective,
        "readiness_score": analysis.readiness.score,
        "critical_blockers_count": analysis.readiness.critical_blockers_count,
        "readiness_disclaimer": analysis.readiness.disclaimer,
        "findings": findings_payload,
        "questionnaire": questionnaire.model_dump(),
        "intake_signature": signature,
    }


@router.post("/{username}/complete-intake", status_code=status.HTTP_201_CREATED)
def complete_public_ai_intake(
    username: str,
    payload: PublicAiCompleteRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Verify server HMAC signature, reconcile draft brief, and persist atomically via service_role."""
    _check_honeypot(payload.website)
    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"submit:{client_ip}:{username.strip().lower()}"
    if not public_enquiry_limiter.allow(rate_key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many submissions recently. Please wait a few minutes and try again.",
        )

    questions_payload = [q.model_dump() for q in payload.questions]
    bundle = _canonical_bundle(
        username=username,
        original_message=payload.original_message,
        readiness_score=payload.readiness_score,
        findings=payload.findings,
        questionnaire_title=payload.questionnaire_title,
        questions=questions_payload,
    )
    if not verify_intake_bundle(settings, bundle, payload.intake_signature):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Analysis payload integrity verification failed. Please regenerate the questionnaire.",
        )

    answers_envelope = {
        "provenance": "client_answer",
        "responses": payload.answers,
        "skipped_question_ids": payload.skipped_question_ids,
        "unanswered_question_ids": payload.unanswered_question_ids,
    }

    synced_brief = build_synced_draft_brief(
        project={"original_message": payload.original_message},
        findings=payload.findings,
        questionnaires=[{"id": "intake-q", "questions": questions_payload}],
        responses=[
            {
                "questionnaire_id": "intake-q",
                "respondent_name": payload.client_name,
                "answers": answers_envelope,
            }
        ],
    )

    try:
        result = service_rest_request(
            settings,
            "POST",
            "rpc/complete_public_ai_intake",
            json_body={
                "p_handle": username.strip().lower(),
                "p_idempotency_key": payload.idempotency_key.strip(),
                "p_client_name": payload.client_name.strip(),
                "p_client_email": payload.client_email.strip(),
                "p_project_title": payload.project_title.strip(),
                "p_original_message": payload.original_message.strip(),
                "p_readiness_score": payload.readiness_score,
                "p_findings": payload.findings,
                "p_questionnaire_title": payload.questionnaire_title,
                "p_questionnaire_description": payload.questionnaire_description,
                "p_questions": questions_payload,
                "p_answers": answers_envelope,
                "p_brief_summary": synced_brief.summary,
                "p_brief_content": synced_brief.content.model_dump(),
                "p_brief_deliverables": [d.model_dump() for d in synced_brief.deliverables],
                "p_brief_acceptance_criteria": synced_brief.acceptance_criteria,
            },
        )
    except SupabaseClientError as exc:
        mapped = 404 if exc.status_code == 404 or "not found" in exc.detail.lower() else exc.status_code
        raise HTTPException(status_code=mapped, detail=exc.detail) from exc

    is_duplicate = isinstance(result, dict) and bool(result.get("duplicate"))
    email_result = None
    if not is_duplicate:
        email_result = send_email_notification(
            settings,
            EmailNotificationRequest(
                recipient_email=payload.client_email.strip(),
                template="response_submitted",
                subject=f"BriefReady received your project enquiry: {payload.project_title.strip()}",
                body_text=(
                    f"Hi {payload.client_name.strip()},\n\n"
                    f"Your project details and questionnaire answers for \"{payload.project_title.strip()}\" "
                    "have been delivered securely to the developer. Unanswered or undecided items remain marked "
                    "\"To be confirmed\"."
                ),
            ),
        ).model_dump()
    else:
        email_result = {
            "status": "skipped_duplicate",
            "provider": settings.email_provider,
            "detail": "Duplicate submission detected; confirmation email not sent again.",
        }

    return {
        **(result if isinstance(result, dict) else {"result": result}),
        "email_delivery": email_result,
    }
