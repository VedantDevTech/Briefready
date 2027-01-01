"""ScopeGuard: semantic support verification and anti-hallucination downgrade engine.

A matching quote alone is insufficient if it does not genuinely support the extracted
meaning (for example, speculative language marked as 'confirmed', or unmentioned tech
stacks/numbers/deadlines extrapolated from vague phrasing).
"""

from __future__ import annotations

import re

from app.schemas.analysis import EvidenceTraceItem, FindingStatus

_SPECULATIVE_MARKERS = re.compile(
    r"\b(maybe|might|possibly|probably|perhaps|later|eventually|eventually|not\s+sure|tbd|not\s+fixed|sometime|if\s+possible|nice\s+to\s+have|roughly|around)\b",
    re.IGNORECASE,
)

_SPECIFIC_TECH_TOKENS = [
    "react",
    "next.js",
    "nextjs",
    "vue",
    "angular",
    "svelte",
    "tailwind",
    "typescript",
    "node.js",
    "nodejs",
    "fastapi",
    "django",
    "flask",
    "laravel",
    "postgres",
    "postgresql",
    "mysql",
    "mongodb",
    "firebase",
    "supabase",
    "stripe",
    "paypal",
    "razorpay",
    "aws",
    "gcp",
    "azure",
    "kubernetes",
    "docker",
    "graphql",
    "redis",
    "twilio",
    "sendgrid",
    "resend",
    "brevo",
    "wordpress",
    "shopify",
]

_NUMBER_WITH_UNIT = re.compile(
    r"(?:\$|€|£|₹|usd|eur|inr|gbp)?\s*\b\d{1,3}(?:,\d{3})*(?:\.\d+)?\s*(?:k|m|usd|eur|inr|days?|weeks?|months?|hours?|pages?|users?|%)\b",
    re.IGNORECASE,
)


def evaluate_scope_guard(
    *,
    statement: str,
    intended_status: FindingStatus,
    evidence_items: list[EvidenceTraceItem],
    original_message: str,
) -> tuple[FindingStatus, list[EvidenceTraceItem], FindingStatus | None, str | None]:
    """Validate whether verified quotes genuinely support the claim and status.

    Returns:
        (final_status, updated_evidence_items, downgraded_from, scope_guard_note)
    """
    if intended_status == "missing":
        return "missing", evidence_items, None, None

    verified_items = [item for item in evidence_items if item.verified]
    if not verified_items:
        note = (
            "ScopeGuard downgraded: no verified source quotation found in the original client message."
        )
        return "unclear" if intended_status == "confirmed" else "missing", evidence_items, intended_status, note

    combined_quotes = " ".join(item.quote for item in verified_items)
    combined_quotes_lower = combined_quotes.lower()
    statement_lower = statement.lower()
    source_lower = original_message.lower()

    reasons: list[str] = []
    downgrade_target: FindingStatus | None = None

    # 1. Speculative wording inside quote cannot be 'confirmed'
    if intended_status == "confirmed" and _SPECULATIVE_MARKERS.search(combined_quotes):
        reasons.append("Quoted source uses tentative or speculative language.")
        downgrade_target = "unclear"
        for item in verified_items:
            if _SPECULATIVE_MARKERS.search(item.quote):
                item.support_status = "weak_support"
                item.support_reason = "Speculative phrasing cannot confirm a committed requirement."

    # 2. Specific technologies mentioned in statement must exist in the original message
    invented_tech = [
        tech
        for tech in _SPECIFIC_TECH_TOKENS
        if re.search(rf"\b{re.escape(tech)}\b", statement_lower)
        and not re.search(rf"\b{re.escape(tech)}\b", source_lower)
    ]
    if invented_tech:
        tech_list = ", ".join(invented_tech)
        reasons.append(
            f"Statement introduces unmentioned technology/service ({tech_list}) not present in the client request."
        )
        downgrade_target = "unclear"
        for item in verified_items:
            item.support_status = "unsupported"
            item.support_reason = f"Quote does not mention: {tech_list}."

    # 3. Specific numbers/budgets/durations in statement must be backed by the original message
    stmt_numbers = {m.group(0).strip().lower() for m in _NUMBER_WITH_UNIT.finditer(statement)}
    if stmt_numbers:
        source_digits = set(re.findall(r"\d+", original_message))
        unbacked_numbers = [
            num for num in stmt_numbers if not (set(re.findall(r"\d+", num)) & source_digits)
        ]
        if unbacked_numbers:
            num_list = ", ".join(sorted(unbacked_numbers))
            reasons.append(
                f"Statement asserts numeric figure(s) ({num_list}) absent from the client request."
            )
            downgrade_target = "unclear"
            for item in verified_items:
                item.support_status = "unsupported"
                item.support_reason = f"Numeric figure(s) not supported by source: {num_list}."

    # 4. Very short generic quote supporting a long specific claim (for non-Latin/short quotes stay careful)
    if (
        intended_status == "confirmed"
        and downgrade_target is None
        and len(combined_quotes.strip()) < 6
        and len(statement.strip()) > 35
    ):
        reasons.append("Matched quotation is too brief to reliably support this detailed confirmed claim.")
        downgrade_target = "unclear"
        for item in verified_items:
            item.support_status = "weak_support"
            item.support_reason = "Short quote provides insufficient semantic support."

    if downgrade_target is not None and intended_status == "confirmed":
        return downgrade_target, evidence_items, intended_status, "ScopeGuard downgraded: " + " ".join(reasons)

    if reasons:
        return intended_status, evidence_items, None, "ScopeGuard warning: " + " ".join(reasons)

    return intended_status, evidence_items, None, None
