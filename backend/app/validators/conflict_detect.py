"""ConflictDetect: deterministic contradiction checks complementing AI findings."""

from __future__ import annotations

import re

from app.schemas.analysis import ContradictionItem

_RULE_CONFLICTS: list[tuple[str, str, str, re.Pattern[str], re.Pattern[str], str]] = [
    (
        "No-login requirement conflicts with user accounts/admin access",
        "critical",
        "authentication",
        re.compile(r"\b(no\s+login|without\s+login|no\s+accounts?|no\s+auth(?:entication)?|public\s+only)\b", re.IGNORECASE),
        re.compile(r"\b(user\s+accounts?|sign\s+up|register|admin\s+(?:panel|dashboard|login)|member\s+portal|patient\s+portal|customer\s+login)\b", re.IGNORECASE),
        "Should users or staff be able to sign in with accounts, or should the entire application remain public without authentication?",
    ),
    (
        "Static site claim conflicts with dynamic backend features",
        "high",
        "architecture",
        re.compile(r"\b(just\s+a\s+static|simple\s+static|brochure\s+only|only\s+informational|single\s+landing\s+page)\b", re.IGNORECASE),
        re.compile(r"\b(online\s+booking|e-?commerce|checkout|payments?|real-?time\s+chat|inventory|cms|dashboard|subscriptions?)\b", re.IGNORECASE),
        "Are dynamic features (booking, payments, accounts, or dashboards) required in Phase 1, or is the initial scope strictly informational?",
    ),
    (
        "Fixed/no-budget tension with open-ended scope phrasing",
        "medium",
        "budget",
        re.compile(r"\b(no\s+budget|zero\s+budget|free\s+only|as\s+cheap\s+as\s+possible|minimal\s+budget)\b", re.IGNORECASE),
        re.compile(r"\b(mobile\s+app\s+and\s+web|ios\s+and\s+android|enterprise|ai\s+assistant|real-?time|multi-?vendor|custom\s+erp)\b", re.IGNORECASE),
        "What is the realistic budget ceiling for Phase 1, and which advanced features can be deferred to a later phase?",
    ),
]


def detect_rule_based_conflicts(
    original_message: str,
    existing_conflicts: list[ContradictionItem],
) -> list[ContradictionItem]:
    """Run deterministic pattern checks and append non-duplicate contradictions."""
    added: list[ContradictionItem] = []
    existing_summaries = " ".join(c.summary.lower() for c in existing_conflicts)

    for idx, (summary, severity, keyword, pat_a, pat_b, question) in enumerate(_RULE_CONFLICTS, start=1):
        if keyword in existing_summaries:
            continue
        match_a = pat_a.search(original_message)
        match_b = pat_b.search(original_message)
        if match_a and match_b:
            added.append(
                ContradictionItem(
                    id=f"conflict-rule-{idx}",
                    summary=summary,
                    severity=severity,  # type: ignore[arg-type]
                    evidence_a=match_a.group(0),
                    evidence_b=match_b.group(0),
                    evidence_a_verified=True,
                    evidence_b_verified=True,
                    resolution_question=question,
                    source="conflict_detect_rule",
                )
            )
    return added
