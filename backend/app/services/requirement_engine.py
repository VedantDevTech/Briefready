"""Requirement intelligence pipeline combining Gemini output with custom Python validators."""

from __future__ import annotations

from datetime import datetime, timezone

from app.schemas.analysis import (
    AcceptanceCriterionItem,
    AnalysisResponse,
    ClarificationQuestionItem,
    ContradictionItem,
    DeliverableItem,
    FeasibilityWarningItem,
    FindingItem,
    FindingStatus,
    RawFinding,
    RawGeminiAnalysis,
    ValidationSummary,
)
from app.validators.clarity_priority import prioritise_questions
from app.validators.conflict_detect import detect_rule_based_conflicts
from app.validators.evidence_trace import verify_quote_in_source
from app.validators.prompt_injection import detect_prompt_injection_signals
from app.validators.readiness_score import calculate_readiness_score
from app.validators.scope_guard import evaluate_scope_guard


def validate_and_enrich_analysis(
    raw: RawGeminiAnalysis,
    original_message: str,
) -> AnalysisResponse:
    """Apply EvidenceTrace, ScopeGuard, ConflictDetect, Clarity Priority, and Readiness Score."""
    injection_signals = detect_prompt_injection_signals(original_message)

    total_quotes = 0
    verified_quotes = 0
    unverified_quotes = 0
    downgrades = 0

    confirmed: list[FindingItem] = []
    unclear: list[FindingItem] = []
    missing: list[FindingItem] = []

    def _process_finding(
        idx: int,
        prefix: str,
        raw_item: RawFinding,
        intended_status: FindingStatus,
    ) -> FindingItem:
        nonlocal total_quotes, verified_quotes, unverified_quotes, downgrades

        evidence_items = []
        for quote in raw_item.evidence_quotes:
            total_quotes += 1
            trace = verify_quote_in_source(quote, original_message)
            if trace.verified:
                verified_quotes += 1
            else:
                unverified_quotes += 1
            evidence_items.append(trace)

        final_status, checked_evidence, downgraded_from, scope_note = evaluate_scope_guard(
            statement=raw_item.statement,
            intended_status=intended_status,
            evidence_items=evidence_items,
            original_message=original_message,
        )
        if downgraded_from is not None:
            downgrades += 1

        provenance = (
            "client_message"
            if final_status in ("confirmed", "unclear")
            and any(e.verified for e in checked_evidence)
            else "ai_suggestion"
        )

        return FindingItem(
            id=f"{prefix}-{idx}",
            category=raw_item.category.strip() or "General",
            statement=raw_item.statement.strip(),
            status=final_status,
            provenance=provenance,
            evidence=checked_evidence,
            to_be_confirmed=(final_status != "confirmed"),
            critical_blocker=raw_item.critical_blocker if final_status != "confirmed" else False,
            downgraded_from=downgraded_from,
            scope_guard_note=scope_note,
        )

    def _route_finding(finding: FindingItem) -> None:
        if finding.status == "confirmed":
            confirmed.append(finding)
        elif finding.status == "unclear":
            unclear.append(finding)
        else:
            missing.append(finding)

    for i, item in enumerate(raw.confirmed_requirements, start=1):
        _route_finding(_process_finding(i, "conf", item, "confirmed"))
    for i, item in enumerate(raw.unclear_requirements, start=1):
        _route_finding(_process_finding(i, "unc", item, "unclear"))
    for i, item in enumerate(raw.missing_requirements, start=1):
        _route_finding(_process_finding(i, "miss", item, "missing"))

    # Contradictions (AI + deterministic ConflictDetect)
    contradictions: list[ContradictionItem] = []
    for i, c in enumerate(raw.contradictions, start=1):
        total_quotes += 2
        ev_a = verify_quote_in_source(c.evidence_a, original_message)
        ev_b = verify_quote_in_source(c.evidence_b, original_message)
        verified_quotes += int(ev_a.verified) + int(ev_b.verified)
        unverified_quotes += int(not ev_a.verified) + int(not ev_b.verified)
        contradictions.append(
            ContradictionItem(
                id=f"conflict-ai-{i}",
                summary=c.summary.strip(),
                severity=c.severity,
                evidence_a=ev_a.quote,
                evidence_b=ev_b.quote,
                evidence_a_verified=ev_a.verified,
                evidence_b_verified=ev_b.verified,
                resolution_question=c.resolution_question.strip(),
                source="ai",
            )
        )

    rule_conflicts = detect_rule_based_conflicts(original_message, contradictions)
    contradictions.extend(rule_conflicts)

    # Feasibility warnings
    feasibility_warnings: list[FeasibilityWarningItem] = []
    for i, w in enumerate(raw.feasibility_warnings, start=1):
        ev_verified = False
        ev_quote = w.evidence_quote
        if ev_quote:
            total_quotes += 1
            trace = verify_quote_in_source(ev_quote, original_message)
            ev_verified = trace.verified
            ev_quote = trace.quote
            if trace.verified:
                verified_quotes += 1
            else:
                unverified_quotes += 1
        feasibility_warnings.append(
            FeasibilityWarningItem(
                id=f"feas-{i}",
                category=w.category.strip() or "Feasibility",
                severity=w.severity,
                warning=w.warning.strip(),
                evidence_quote=ev_quote,
                evidence_verified=ev_verified,
                recommendation=w.recommendation.strip(),
            )
        )

    # Confirmed deliverables (require verified source quote; otherwise downgrade to to_be_confirmed)
    deliverables: list[DeliverableItem] = []
    for i, d in enumerate(raw.confirmed_deliverables, start=1):
        verified_list: list[str] = []
        for q in d.evidence_quotes:
            total_quotes += 1
            trace = verify_quote_in_source(q, original_message)
            if trace.verified:
                verified_quotes += 1
                verified_list.append(trace.quote)
            else:
                unverified_quotes += 1
        has_verified = len(verified_list) > 0
        if not has_verified:
            downgrades += 1
        deliverables.append(
            DeliverableItem(
                id=f"deliv-{i}",
                statement=d.statement.strip(),
                status="confirmed" if has_verified else "to_be_confirmed",
                evidence_quotes=verified_list if has_verified else d.evidence_quotes,
                evidence_verified=has_verified,
                provenance="client_message" if has_verified else "ai_suggestion",
            )
        )

    # Proposed acceptance criteria (ALWAYS require human approval)
    acceptance_criteria: list[AcceptanceCriterionItem] = []
    for i, ac in enumerate(raw.proposed_acceptance_criteria, start=1):
        linked_id = None
        if ac.linked_deliverable_index is not None and 0 <= ac.linked_deliverable_index < len(deliverables):
            linked_id = deliverables[ac.linked_deliverable_index].id
        acceptance_criteria.append(
            AcceptanceCriterionItem(
                id=f"ac-{i}",
                statement=ac.statement.strip(),
                status="proposed",
                requires_human_approval=True,
                linked_deliverable_id=linked_id,
            )
        )

    # Clarification questions prioritised via Clarity Priority Engine
    raw_questions = [
        ClarificationQuestionItem(
            id=f"q-{i}",
            priority_rank=i,
            priority_tier="critical" if q.is_critical_blocker else "medium",
            category=q.category.strip() or "Scope",
            question=q.question.strip(),
            rationale=q.rationale.strip(),
            suggested_input_type=q.suggested_input_type,
            is_critical_blocker=q.is_critical_blocker,
        )
        for i, q in enumerate(raw.clarification_questions, start=1)
    ]
    prioritised_questions = prioritise_questions(raw_questions)

    readiness = calculate_readiness_score(
        project_objective=raw.project_objective,
        confirmed=confirmed,
        unclear=unclear,
        missing=missing,
        contradictions=contradictions,
        feasibility_warnings=feasibility_warnings,
    )

    return AnalysisResponse(
        detected_language=raw.detected_language.strip() or "Unknown",
        project_objective=raw.project_objective.strip() or "To be confirmed",
        project_category=raw.project_category.strip() or "General Software / Web",
        original_message=original_message,
        confirmed_requirements=confirmed,
        unclear_requirements=unclear,
        missing_requirements=missing,
        contradictions=contradictions,
        feasibility_warnings=feasibility_warnings,
        clarification_questions=prioritised_questions,
        confirmed_deliverables=deliverables,
        proposed_acceptance_criteria=acceptance_criteria,
        readiness=readiness,
        validation_summary=ValidationSummary(
            total_quotes_checked=total_quotes,
            verified_quotes=verified_quotes,
            unverified_quotes_rejected=unverified_quotes,
            scope_guard_downgrades=downgrades,
            rule_conflicts_added=len(rule_conflicts),
        ),
        prompt_injection_signals=injection_signals,
        analysed_at=datetime.now(timezone.utc),
    )
