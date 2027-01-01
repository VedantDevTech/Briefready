"""ScopeDiff engine: compares structured project brief versions without inventing estimates."""

from __future__ import annotations

from typing import Any

from app.schemas.briefs import DiffChangeItem, ScopeDiffResponse

_SCALAR_FIELDS: list[tuple[str, str, str | None]] = [
    ("confirmed_scope", "Confirmed Scope", "Scope statement changed — review impact on effort."),
    ("budget", "Budget", "Budget changed — developer review required before confirming."),
    ("deadline", "Timeline / Deadline", "Deadline changed — verify schedule feasibility with team."),
    ("design_preferences", "Design Preferences", None),
    ("responsibilities", "Responsibilities", None),
]

_LIST_FIELDS: list[tuple[str, str, str | None]] = [
    ("features", "Features", "Feature set changed — review scope and integration impact."),
    ("unresolved_decisions", "Unresolved Decisions", None),
]


def _diff_string_lists(
    section_label: str,
    before_list: list[str],
    after_list: list[str],
) -> list[DiffChangeItem]:
    changes: list[DiffChangeItem] = []
    before_clean = [s.strip() for s in before_list if s and s.strip()]
    after_clean = [s.strip() for s in after_list if s and s.strip()]
    before_set = set(before_clean)
    after_set = set(after_clean)

    for item in after_clean:
        if item not in before_set:
            changes.append(
                DiffChangeItem(section=section_label, change_type="added", after=item)
            )
    for item in before_clean:
        if item not in after_set:
            changes.append(
                DiffChangeItem(section=section_label, change_type="removed", before=item)
            )
    return changes


def compute_scope_diff(
    from_brief: dict[str, Any],
    to_brief: dict[str, Any],
) -> ScopeDiffResponse:
    """Compare two brief_versions dicts and flag explicit change impacts for developer review."""
    changes: list[DiffChangeItem] = []
    impact_flags: list[str] = []

    from_content = from_brief.get("content") or {}
    to_content = to_brief.get("content") or {}

    # 1. Scalar fields (budget, deadline, confirmed_scope, design, responsibilities)
    for key, label, flag_msg in _SCALAR_FIELDS:
        before_val = str(from_content.get(key, "") or "").strip()
        after_val = str(to_content.get(key, "") or "").strip()
        if before_val != after_val:
            change_type = "added" if not before_val else ("removed" if not after_val else "modified")
            changes.append(
                DiffChangeItem(
                    section=label,
                    change_type=change_type,  # type: ignore[arg-type]
                    before=before_val or None,
                    after=after_val or None,
                )
            )
            if flag_msg and flag_msg not in impact_flags:
                impact_flags.append(flag_msg)

    # 2. List fields inside content (features, unresolved_decisions)
    for key, label, flag_msg in _LIST_FIELDS:
        list_changes = _diff_string_lists(
            label,
            list(from_content.get(key) or []),
            list(to_content.get(key) or []),
        )
        if list_changes:
            changes.extend(list_changes)
            if flag_msg and flag_msg not in impact_flags:
                impact_flags.append(flag_msg)

    # 3. Deliverables checklist
    from_delivs = [
        str(d.get("title", "")).strip()
        for d in (from_brief.get("deliverables") or [])
        if isinstance(d, dict) and d.get("title")
    ]
    to_delivs = [
        str(d.get("title", "")).strip()
        for d in (to_brief.get("deliverables") or [])
        if isinstance(d, dict) and d.get("title")
    ]
    deliv_changes = _diff_string_lists("Deliverables", from_delivs, to_delivs)
    if deliv_changes:
        changes.extend(deliv_changes)
        impact_flags.append("Deliverables list changed — confirm client sign-off on updated scope.")

    # 4. Acceptance criteria
    ac_changes = _diff_string_lists(
        "Acceptance Criteria",
        list(from_brief.get("acceptance_criteria") or []),
        list(to_brief.get("acceptance_criteria") or []),
    )
    if ac_changes:
        changes.extend(ac_changes)

    return ScopeDiffResponse(
        from_version=int(from_brief.get("version_number", 1)),
        to_version=int(to_brief.get("version_number", 2)),
        changes=changes,
        impact_flags=impact_flags,
    )
