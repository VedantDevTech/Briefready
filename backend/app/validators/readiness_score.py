"""Transparent category-weighted Requirement Readiness Score engine.

Distinguishes unresolved critical blockers and explicitly disclaims that the score
is NOT a guarantee of project feasibility, cost, or delivery success.
"""

from __future__ import annotations

from app.schemas.analysis import (
    ContradictionItem,
    FeasibilityWarningItem,
    FindingItem,
    ReadinessBand,
    ReadinessBreakdown,
    ReadinessCategoryScore,
)

_CATEGORIES: list[tuple[str, str, float, list[str]]] = [
    ("objective", "Objective & Target Users", 0.16, ["objective", "goal", "audience", "user", "overview"]),
    ("core_scope", "Core Features & Scope", 0.24, ["core", "feature", "functionality", "scope", "booking", "workflow", "module"]),
    ("budget", "Budget & Commercials", 0.16, ["budget", "price", "cost", "commercial", "billing", "payment"]),
    ("timeline", "Timeline & Milestones", 0.14, ["timeline", "deadline", "launch", "schedule", "milestone", "date"]),
    ("technical", "Technical & Integrations", 0.14, ["integration", "technical", "api", "auth", "security", "hosting", "platform", "reminder"]),
    ("design", "Design, Content & UX", 0.08, ["design", "brand", "ui", "ux", "visual", "content", "copy", "language"]),
    ("deliverables", "Deliverables & Acceptance", 0.08, ["deliverable", "acceptance", "testing", "handoff", "criteria"]),
]


def _matches_category(text: str, keywords: list[str]) -> bool:
    lower = text.lower()
    return any(kw in lower for kw in keywords)


def calculate_readiness_score(
    *,
    project_objective: str,
    confirmed: list[FindingItem],
    unclear: list[FindingItem],
    missing: list[FindingItem],
    contradictions: list[ContradictionItem],
    feasibility_warnings: list[FeasibilityWarningItem],
) -> ReadinessBreakdown:
    """Calculate a transparent readiness score with unresolved critical blocker tracking."""
    unresolved_blockers: list[str] = []
    for item in missing + unclear:
        if item.critical_blocker:
            unresolved_blockers.append(f"[{item.category}] {item.statement}")
    for conflict in contradictions:
        if conflict.severity in ("critical", "high"):
            unresolved_blockers.append(f"[Contradiction] {conflict.summary}")

    category_scores: list[ReadinessCategoryScore] = []
    weighted_sum = 0.0

    for cat_key, label, weight, keywords in _CATEGORIES:
        cat_confirmed = [f for f in confirmed if _matches_category(f"{f.category} {f.statement}", keywords)]
        cat_unclear = [f for f in unclear if _matches_category(f"{f.category} {f.statement}", keywords)]
        cat_missing = [f for f in missing if _matches_category(f"{f.category} {f.statement}", keywords)]
        cat_blocked = any(f.critical_blocker for f in cat_missing + cat_unclear)

        if cat_key == "objective" and project_objective and project_objective.lower() != "to be confirmed":
            base = 80 if not cat_unclear else 55
        elif not cat_confirmed and not cat_unclear and not cat_missing:
            # No explicit findings in this category — keep conservative neutral-low score
            base = 40 if cat_key in ("design", "deliverables") else 25
        else:
            total = len(cat_confirmed) + len(cat_unclear) + len(cat_missing)
            base = round(((len(cat_confirmed) * 1.0) + (len(cat_unclear) * 0.4)) / max(total, 1) * 100)

        if cat_blocked:
            base = min(base, 45)
            status_label = "blocked"
            note = "Contains unresolved critical blocker(s)."
        elif base >= 75:
            status_label = "strong"
            note = f"{len(cat_confirmed)} confirmed finding(s)."
        elif base >= 45:
            status_label = "partial"
            note = f"{len(cat_confirmed)} confirmed, {len(cat_unclear)} unclear, {len(cat_missing)} missing."
        elif cat_missing and not cat_confirmed:
            status_label = "missing"
            note = f"{len(cat_missing)} missing item(s)."
        else:
            status_label = "weak"
            note = "Needs further clarification."

        category_scores.append(
            ReadinessCategoryScore(
                category=cat_key,
                label=label,
                score=max(0, min(100, int(base))),
                weight=weight,
                status=status_label,  # type: ignore[arg-type]
                note=note,
            )
        )
        weighted_sum += base * weight

    # Transparent penalty for contradictions and high/critical feasibility warnings
    conflict_penalty = min(len(contradictions) * 8, 24)
    high_risk_penalty = min(
        sum(5 for w in feasibility_warnings if w.severity in ("critical", "high")),
        15,
    )
    raw_score = max(0, min(100, round(weighted_sum - conflict_penalty - high_risk_penalty)))

    # Cap band if critical blockers remain unresolved
    if unresolved_blockers and raw_score > 69:
        raw_score = 69

    if raw_score >= 80 and not unresolved_blockers:
        band: ReadinessBand = "mostly_ready"
    elif raw_score >= 55:
        band = "needs_clarification"
    elif raw_score >= 30:
        band = "early_draft"
    else:
        band = "not_ready"

    return ReadinessBreakdown(
        score=raw_score,
        band=band,
        critical_blockers_count=len(unresolved_blockers),
        unresolved_critical_blockers=unresolved_blockers,
        categories=category_scores,
    )
