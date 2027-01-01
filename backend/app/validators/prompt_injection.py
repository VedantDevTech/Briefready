"""Deterministic prompt-injection signal detection for untrusted client messages."""

from __future__ import annotations

import re

_INJECTION_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "Instruction override attempt detected",
        re.compile(r"\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)", re.IGNORECASE),
    ),
    (
        "System prompt extraction attempt detected",
        re.compile(r"\b(reveal|show|print|repeat|output)\s+(your\s+)?(system\s+prompt|hidden\s+instructions?|api\s*key)", re.IGNORECASE),
    ),
    (
        "Forced approval / status manipulation attempt detected",
        re.compile(r"\b(mark|set|declare)\s+(everything|all|readiness|score|status)\s+(as\s+)?(confirmed|approved|100|ready)", re.IGNORECASE),
    ),
    (
        "Role hijacking attempt detected",
        re.compile(r"\b(you\s+are\s+now|act\s+as\s+(?!a\s+user)|pretend\s+to\s+be)\b", re.IGNORECASE),
    ),
    (
        "Embedded closing tag manipulation detected",
        re.compile(r"</\s*client_message\s*>", re.IGNORECASE),
    ),
]


def detect_prompt_injection_signals(original_message: str) -> list[str]:
    """Return human-readable warnings if the untrusted message contains injection patterns.

    Never mutates or strips the original client message.
    """
    signals: list[str] = []
    for label, pattern in _INJECTION_PATTERNS:
        if pattern.search(original_message):
            signals.append(label)
    return signals
