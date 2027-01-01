"""Automatically map verified findings and submitted client responses into a draft brief.

Preserves strict provenance ('client_message', 'client_answer', 'ai_suggestion') and
NEVER converts unanswered/skipped fields into confirmed requirements.
"""

from __future__ import annotations

from typing import Any

from app.schemas.briefs import BriefContent, BriefVersionCreate, DeliverableCheckItem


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

    # 1. Verified findings from original client message
    for idx, f in enumerate(findings, start=1):
        status = str(f.get("status", "unclear"))
        category = str(f.get("category", "General")).strip()
        statement = str(f.get("statement", "")).strip()
        provenance = str(f.get("provenance", "ai_suggestion"))
        if not statement:
            continue

        if status == "confirmed":
            confirmed_scope_lines.append(f"[{provenance}] {statement}")
            cat_lower = category.lower()
            if "budget" in cat_lower:
                budget_parts.append(f"{statement} (source: {provenance})")
            elif any(k in cat_lower for k in ("timeline", "deadline", "schedule")):
                deadline_parts.append(f"{statement} (source: {provenance})")
            elif any(k in cat_lower for k in ("design", "visual", "brand")):
                design_parts.append(f"{statement} (source: {provenance})")
            elif "deliverable" in cat_lower:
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
            # Unclear / missing stay explicitly unresolved!
            unresolved_decisions.append(f"[{status} / {category}] {statement} — To be confirmed")

    # Index question labels & types by questionnaire_id + question_id
    question_meta: dict[tuple[str, str], dict[str, Any]] = {}
    for qn in questionnaires:
        qid = str(qn.get("id", ""))
        for q in qn.get("questions") or []:
            if isinstance(q, dict) and q.get("id"):
                question_meta[(qid, str(q["id"]))] = q

    # 2. Explicitly submitted client answers (NEVER convert unanswered/skipped to confirmed!)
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
            label_lower = label.lower()

            entry = f"{label}: {formatted} (client_answer from {respondent})"
            if input_type == "budget" or "budget" in label_lower:
                budget_parts.append(entry)
            elif input_type == "date" or any(k in label_lower for k in ("deadline", "launch", "timeline")):
                deadline_parts.append(entry)
            elif input_type in ("visual_preference", "color", "reference_url") or "design" in label_lower:
                design_parts.append(entry)
            elif any(k in label_lower for k in ("responsib", "provide", "content", "hosting")):
                responsibilities_parts.append(entry)
            else:
                confirmed_scope_lines.append(f"[client_answer] {label}: {formatted}")

        for missing_q_id in unanswered_ids:
            q_def = question_meta.get((qn_id, missing_q_id), {})
            label = str(q_def.get("label") or missing_q_id).strip()
            unresolved_decisions.append(f"[unanswered question] {label} — To be confirmed")

    if not confirmed_scope_lines and project.get("original_message"):
        confirmed_scope_lines.append(
            f"[client_message verbatim] {str(project['original_message']).strip()}"
        )

    # Deduplicate unresolved decisions preserving order
    seen_unresolved: set[str] = set()
    deduped_unresolved: list[str] = []
    for item in unresolved_decisions:
        if item not in seen_unresolved:
            seen_unresolved.add(item)
            deduped_unresolved.append(item)

    return BriefVersionCreate(
        summary=(
            f"Auto-synced draft brief combining {len(findings)} finding(s) and "
            f"{len(responses)} client response(s). Unanswered items remain marked To be confirmed."
        ),
        content=BriefContent(
            confirmed_scope="\n".join(confirmed_scope_lines),
            features=features,
            design_preferences="\n".join(design_parts),
            budget="\n".join(budget_parts) if budget_parts else "To be confirmed",
            deadline="\n".join(deadline_parts) if deadline_parts else "To be confirmed",
            responsibilities="\n".join(responsibilities_parts),
            unresolved_decisions=deduped_unresolved,
        ),
        deliverables=deliverables,
        acceptance_criteria=acceptance_criteria,
    )
