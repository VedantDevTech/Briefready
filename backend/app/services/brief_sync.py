"""Automatically map verified findings and submitted client responses into a draft brief.

Safety & Responsible AI guarantees:
- Preserves strict provenance ('client_message', 'client_answer', 'ai_suggestion').
- NEVER promotes an entire ambiguous raw client message into confirmed_scope.
- NEVER converts unanswered, skipped, undecided ('maybe', 'tbd', 'not sure', 'later'),
  or conflicting client answers into confirmed requirements.
- Reconciles explicitly resolved client answers against matching unresolved findings.
"""

from __future__ import annotations

import re
from typing import Any

from app.schemas.briefs import BriefContent, BriefVersionCreate, DeliverableCheckItem

_UNDECIDED_ANSWER_RE = re.compile(
    r"\b(not\s+sure|unsure|tbd|to\s+be\s+(?:decided|confirmed)|maybe|might|don'?t\s+know|undecided|depends|later|not\s+fixed|no\s+idea|n/?a)\b",
    re.IGNORECASE,
)


def _is_undecided_answer(text: str) -> bool:
    return bool(_UNDECIDED_ANSWER_RE.search(text.strip()))


def _format_answer_value(value: Any) -> str:
    if value is None or value == "":
        return ""
    if isinstance(value, list):
        return ", ".join(str(v) for v in value if v is not None and str(v).strip())
    if isinstance(value, dict):
        parts: list[str] = []
        if value.get("selected_styles"):
            parts.append("Styles: " + ", ".join(str(s) for s in value["selected_styles"]))
        if value.get("custom_suggestion"):
            parts.append(f"Notes: {value['custom_suggestion']}")
        if value.get("reference_urls"):
            parts.append("References: " + ", ".join(str(u) for u in value["reference_urls"]))
        return " | ".join(parts)
    if isinstance(value, bool):
        return "Yes" if value else "No"
    return str(value).strip()


def _detect_bucket(label_or_cat: str, input_type: str = "") -> str:
    lower = label_or_cat.lower()
    if input_type == "budget" or any(k in lower for k in ("budget", "price", "cost", "pricing")):
        return "budget"
    if input_type == "date" or any(k in lower for k in ("deadline", "launch", "timeline", "schedule")):
        return "deadline"
    if input_type in ("visual_preference", "color", "reference_url") or any(
        k in lower for k in ("design", "visual", "brand", "style")
    ):
        return "design"
    if any(k in lower for k in ("responsib", "content ownership", "hosting")):
        return "responsibilities"
    if "deliverable" in lower:
        return "deliverables"
    return "general"


def build_synced_draft_brief(
    *,
    project: dict[str, Any],
    findings: list[dict[str, Any]],
    questionnaires: list[dict[str, Any]],
    responses: list[dict[str, Any]],
) -> BriefVersionCreate:
    """Merge verified requirement findings and client questionnaire answers into a draft brief."""
    confirmed_scope_lines: list[str] = []
    features: list[str] = []
    deliverables: list[DeliverableCheckItem] = []
    unresolved_decisions: list[str] = []
    acceptance_criteria: list[str] = []
    budget_parts: list[str] = []
    deadline_parts: list[str] = []
    design_parts: list[str] = []
    responsibilities_parts: list[str] = []

    # Index question metadata by (questionnaire_id, question_id)
    question_meta: dict[tuple[str, str], dict[str, Any]] = {}
    for qn in questionnaires:
        qid = str(qn.get("id", ""))
        for q in qn.get("questions") or []:
            if isinstance(q, dict) and q.get("id"):
                question_meta[(qid, str(q["id"]))] = q

    # Track explicitly answered values per question to detect conflicts & resolve categories
    resolved_buckets: set[str] = set()
    values_by_question: dict[str, list[tuple[str, str]]] = {}

    for resp in responses:
        qn_id = str(resp.get("questionnaire_id", ""))
        answers_envelope = resp.get("answers") or {}
        answer_map = answers_envelope.get("responses") or {}
        unanswered_ids = set(answers_envelope.get("unanswered_question_ids") or [])
        respondent = str(resp.get("respondent_name") or "Client").strip()

        for q_key, raw_val in answer_map.items():
            if q_key in unanswered_ids:
                continue
            formatted = _format_answer_value(raw_val)
            if not formatted:
                continue
            q_def = question_meta.get((qn_id, q_key), {})
            label = str(q_def.get("label") or q_key).strip()
            input_type = str(q_def.get("input_type") or "text").lower()

            if _is_undecided_answer(formatted):
                unresolved_decisions.append(
                    f"[undecided client_answer] {label}: \"{formatted}\" — To be confirmed"
                )
                continue

            values_by_question.setdefault(f"{qn_id}:{q_key}", []).append((respondent, formatted))
            bucket = _detect_bucket(label, input_type)
            entry = f"{label}: {formatted} (client_answer from {respondent})"

            if bucket == "budget":
                budget_parts.append(entry)
                resolved_buckets.add("budget")
            elif bucket == "deadline":
                deadline_parts.append(entry)
                resolved_buckets.add("deadline")
            elif bucket == "design":
                design_parts.append(entry)
                resolved_buckets.add("design")
            elif bucket == "responsibilities":
                responsibilities_parts.append(entry)
                resolved_buckets.add("responsibilities")
            else:
                confirmed_scope_lines.append(f"[client_answer] {label}: {formatted}")

        for missing_q_id in unanswered_ids:
            q_def = question_meta.get((qn_id, missing_q_id), {})
            label = str(q_def.get("label") or missing_q_id).strip()
            unresolved_decisions.append(f"[unanswered question] {label} — To be confirmed")

    # Flag conflicting answers submitted for the same question across responses
    conflicting_buckets: set[str] = set()
    for composite_key, entries in values_by_question.items():
        distinct = {val.lower() for _, val in entries}
        if len(distinct) > 1:
            qn_id, q_key = composite_key.split(":", 1)
            q_def = question_meta.get((qn_id, q_key), {})
            label = str(q_def.get("label") or q_key).strip()
            input_type = str(q_def.get("input_type") or "text").lower()
            conflicting_buckets.add(_detect_bucket(label, input_type))
            summary_vals = " vs. ".join(f"{who}: \"{val}\"" for who, val in entries)
            unresolved_decisions.append(
                f"[conflicting client answers] {label} ({summary_vals}) — To be confirmed"
            )

    # Remove conflicting buckets from resolved set so they are NOT treated as confirmed
    resolved_buckets -= conflicting_buckets

    # 1. Verified findings from original client message (reconciled with resolved answers)
    for idx, f in enumerate(findings, start=1):
        status = str(f.get("status", "unclear"))
        category = str(f.get("category", "General")).strip()
        statement = str(f.get("statement", "")).strip()
        provenance = str(f.get("provenance", "ai_suggestion"))
        if not statement:
            continue

        bucket = _detect_bucket(category)

        if status == "confirmed":
            confirmed_scope_lines.append(f"[{provenance}] {statement}")
            if bucket == "budget":
                budget_parts.append(f"{statement} (source: {provenance})")
            elif bucket == "deadline":
                deadline_parts.append(f"{statement} (source: {provenance})")
            elif bucket == "design":
                design_parts.append(f"{statement} (source: {provenance})")
            elif bucket == "deliverables":
                deliverables.append(
                    DeliverableCheckItem(
                        id=f"deliv-sync-{idx}",
                        title=statement,
                        completed=False,
                        confirmed=True,
                        provenance="client_message" if provenance == "client_message" else "ai_suggestion",
                    )
                )
            else:
                features.append(statement)
        else:
            # Skip unresolved finding only if a clear, non-conflicting client answer resolved its bucket
            if bucket in resolved_buckets and bucket in ("budget", "deadline", "design", "responsibilities"):
                continue
            unresolved_decisions.append(f"[{status} / {category}] {statement} — To be confirmed")

    # Never promote an entire ambiguous raw message into confirmed_scope!
    if not confirmed_scope_lines:
        confirmed_scope_text = "To be confirmed — no confirmed requirements extracted yet."
    else:
        confirmed_scope_text = "\n".join(confirmed_scope_lines)

    # Deduplicate unresolved decisions preserving order
    seen_unresolved: set[str] = set()
    deduped_unresolved: list[str] = []
    for item in unresolved_decisions:
        if item not in seen_unresolved:
            seen_unresolved.add(item)
            deduped_unresolved.append(item)

    budget_text = (
        "To be confirmed (conflicting answers — see Unresolved Decisions)"
        if "budget" in conflicting_buckets
        else ("\n".join(budget_parts) if budget_parts else "To be confirmed")
    )
    deadline_text = (
        "To be confirmed (conflicting answers — see Unresolved Decisions)"
        if "deadline" in conflicting_buckets
        else ("\n".join(deadline_parts) if deadline_parts else "To be confirmed")
    )

    return BriefVersionCreate(
        summary=(
            f"Auto-synced draft brief combining {len(findings)} finding(s) and "
            f"{len(responses)} client response(s). Unanswered, undecided, and conflicting items "
            "remain marked To be confirmed."
        ),
        content=BriefContent(
            confirmed_scope=confirmed_scope_text,
            features=features,
            design_preferences="\n".join(design_parts),
            budget=budget_text,
            deadline=deadline_text,
            responsibilities="\n".join(responsibilities_parts),
            unresolved_decisions=deduped_unresolved,
        ),
        deliverables=deliverables,
        acceptance_criteria=acceptance_criteria,
    )
