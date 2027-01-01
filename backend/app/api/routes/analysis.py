"""AI requirement intelligence route using Gemini + custom Python validators."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_authenticated_user
from app.schemas.analysis import AnalysisRequest, AnalysisResponse
from app.services.gemini_service import GeminiServiceError, analyse_with_gemini
from app.services.requirement_engine import validate_and_enrich_analysis
from app.services.supabase_client import SupabaseClientError, rest_request

router = APIRouter(prefix="/analysis", tags=["analysis"])


@router.post("/extract", response_model=AnalysisResponse)
def extract_requirements(
    payload: AnalysisRequest,
    user: AuthenticatedUser = Depends(require_authenticated_user),
    settings: Settings = Depends(get_settings),
) -> AnalysisResponse:
    """Analyse a pasted client request with Gemini and validate via EvidenceTrace & ScopeGuard.

    Optionally persists validated findings and readiness score to an owned project.
    """
    message = payload.original_message.strip()
    if len(message) < 10:
        raise HTTPException(
            status_code=422,
            detail="Please provide at least 10 characters of the original client request.",
        )

    # Verify project ownership BEFORE spending Gemini tokens if project_id is supplied
    if payload.project_id:
        try:
            rows = rest_request(
                settings,
                "GET",
                "projects",
                bearer_token=user.access_token,
                params={
                    "select": "id",
                    "id": f"eq.{payload.project_id}",
                    "owner_id": f"eq.{user.user_id}",
                },
            )
        except SupabaseClientError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
        if not rows:
            raise HTTPException(
                status_code=404,
                detail="Referenced project not found or not owned by the signed-in user.",
            )

    try:
        raw_analysis = analyse_with_gemini(settings, message)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    result = validate_and_enrich_analysis(raw_analysis, message)

    # Optional persistence to Supabase under caller's RLS scope
    if payload.project_id:
        all_findings = (
            result.confirmed_requirements
            + result.unclear_requirements
            + result.missing_requirements
        )
        finding_rows = [
            {
                "project_id": payload.project_id,
                "owner_id": user.user_id,
                "category": f.category,
                "statement": f.statement,
                "status": f.status,
                "provenance": f.provenance,
                "evidence": [e.model_dump() for e in f.evidence],
                "to_be_confirmed": f.to_be_confirmed,
                "rationale": f.scope_guard_note,
            }
            for f in all_findings
        ]
        try:
            if finding_rows:
                rest_request(
                    settings,
                    "POST",
                    "requirement_findings",
                    bearer_token=user.access_token,
                    json_body=finding_rows,
                )
            rest_request(
                settings,
                "PATCH",
                "projects",
                bearer_token=user.access_token,
                params={"id": f"eq.{payload.project_id}", "owner_id": f"eq.{user.user_id}"},
                json_body={
                    "original_message": message,
                    "readiness_score": result.readiness.score,
                    "status": "awaiting_client" if result.readiness.critical_blockers_count > 0 else "in_review",
                },
            )
            result = result.model_copy(update={"persisted_to_project_id": payload.project_id})
        except SupabaseClientError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return result
