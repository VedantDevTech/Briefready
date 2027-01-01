"""Clarity Priority Engine: deterministic ranking of clarification questions."""

from __future__ import annotations

from app.schemas.analysis import ClarificationQuestionItem, SeverityLevel

_CATEGORY_WEIGHTS: dict[str, int] = {
    "budget": 95,
    "commercial": 95,
    "pricing": 90,
    "timeline": 90,
    "deadline": 90,
    "scope": 88,
    "core functionality": 86,
    "authentication": 85,
    "security": 85,
    "payments": 85,
    "deliverables": 82,
    "integrations": 75,
    "roles": 74,
    "content": 60,
    "design": 52,
    "branding": 48,
    "visual": 45,
}

_TIER_SCORES: dict[SeverityLevel, int] = {
    "critical": 400,
    "high": 300,
    "medium": 200,
    "low": 100,
}


def prioritise_questions(
    questions: list[ClarificationQuestionItem],
) -> list[ClarificationQuestionItem]:
    """Rank clarification questions deterministically by blocker impact and category weight."""

    def _score(item: ClarificationQuestionItem) -> tuple[int, int, str]:
        cat_lower = item.category.lower()
        cat_weight = 50
        for key, weight in _CATEGORY_WEIGHTS.items():
            if key in cat_lower:
                cat_weight = max(cat_weight, weight)
        blocker_bonus = 120 if item.is_critical_blocker else 0
        tier_score = _TIER_SCORES.get(item.priority_tier, 200)
        return (blocker_bonus + tier_score + cat_weight, 1 if item.is_critical_blocker else 0, item.category)

    ranked = sorted(questions, key=_score, reverse=True)
    result: list[ClarificationQuestionItem] = []
    for rank, q in enumerate(ranked, start=1):
        tier: SeverityLevel = q.priority_tier
        if q.is_critical_blocker:
            tier = "critical"
        elif rank <= 2 and tier not in ("critical", "high"):
            tier = "high"
        result.append(q.model_copy(update={"priority_rank": rank, "priority_tier": tier}))
    return result
