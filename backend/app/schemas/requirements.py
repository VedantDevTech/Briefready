"""Shared requirement engineering schemas (foundation for Phase 3+)."""

from typing import Literal
from pydantic import BaseModel, Field

RequirementStatus = Literal["confirmed", "unclear", "missing"]
RequirementProvenance = Literal["client_message", "client_answer", "ai_suggestion"]


class EvidenceSpan(BaseModel):
    """Source evidence excerpt linking a finding to original client text."""

    quote: str = Field(..., min_length=1)
    start_char: int | None = None
    end_char: int | None = None


class RequirementItem(BaseModel):
    """Structured requirement item with provenance and evidence tracking."""

    id: str
    category: str
    statement: str
    status: RequirementStatus
    provenance: RequirementProvenance
    evidence: list[EvidenceSpan] = Field(default_factory=list)
    to_be_confirmed: bool = False
