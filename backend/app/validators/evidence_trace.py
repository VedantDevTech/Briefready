"""EvidenceTrace: exact & whitespace-normalized substring verification against source text."""

from __future__ import annotations

import re

from app.schemas.analysis import EvidenceTraceItem


def _normalize_with_map(text: str) -> tuple[str, list[int]]:
    """Collapse contiguous whitespace to single spaces while mapping indices back to original."""
    out_chars: list[str] = []
    idx_map: list[int] = []
    in_ws = False
    for i, ch in enumerate(text):
        if ch.isspace():
            if not in_ws and out_chars:
                out_chars.append(" ")
                idx_map.append(i)
            in_ws = True
        else:
            out_chars.append(ch)
            idx_map.append(i)
            in_ws = False
    return "".join(out_chars).strip(), idx_map


def verify_quote_in_source(quote: str, original_message: str) -> EvidenceTraceItem:
    """Verify that a quoted phrase genuinely appears in the original client message."""
    cleaned = quote.strip().strip('"“”\'‘’')
    if not cleaned:
        return EvidenceTraceItem(
            quote=quote,
            verified=False,
            match_method="unverified",
            support_status="not_found",
            support_reason="Empty quotation cannot serve as source evidence.",
        )

    # 1. Exact substring match (case-sensitive first, then case-insensitive)
    exact_idx = original_message.find(cleaned)
    if exact_idx != -1:
        return EvidenceTraceItem(
            quote=cleaned,
            verified=True,
            start_char=exact_idx,
            end_char=exact_idx + len(cleaned),
            match_method="exact",
            support_status="supported",
        )

    ci_idx = original_message.lower().find(cleaned.lower())
    if ci_idx != -1:
        matched_slice = original_message[ci_idx : ci_idx + len(cleaned)]
        return EvidenceTraceItem(
            quote=matched_slice,
            verified=True,
            start_char=ci_idx,
            end_char=ci_idx + len(matched_slice),
            match_method="exact",
            support_status="supported",
        )

    # 2. Whitespace-normalized match (handles line breaks / double spaces from WhatsApp/email)
    norm_source, idx_map = _normalize_with_map(original_message)
    norm_quote = re.sub(r"\s+", " ", cleaned).strip()
    norm_idx = norm_source.lower().find(norm_quote.lower())
    if norm_idx != -1 and idx_map:
        start_orig = idx_map[min(norm_idx, len(idx_map) - 1)]
        end_pos_norm = min(norm_idx + len(norm_quote) - 1, len(idx_map) - 1)
        end_orig = idx_map[end_pos_norm] + 1
        return EvidenceTraceItem(
            quote=original_message[start_orig:end_orig],
            verified=True,
            start_char=start_orig,
            end_char=end_orig,
            match_method="normalized",
            support_status="supported",
        )

    return EvidenceTraceItem(
        quote=cleaned,
        verified=False,
        match_method="unverified",
        support_status="not_found",
        support_reason="Quoted phrase does not appear verbatim in the original client message.",
    )
