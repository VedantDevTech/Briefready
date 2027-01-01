"""Pydantic schemas for AI-generated adaptive questionnaires and client responses."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

QuestionnaireInputType = Literal[
    "dropdown",
    "multi_select",
    "checkbox",
    "radio",
    "text",
    "textarea",
    "number",
    "budget",
    "date",
    "color",
    "visual_preference",
    "reference_url",
    "comments",
]

QuestionPriority = Literal["critical", "high", "medium", "low"]
ConditionOperator = Literal["equals", "not_equals", "includes", "not_empty"]

VISUAL_STYLE_DEFAULTS = [
    "minimalist",
    "luxury",
    "corporate",
    "creative",
    "dark",
    "elegant",
]


class QuestionValidationRules(BaseModel):
    """Validation constraints applied client-side and server-side."""

    required: bool = False
    min_length: int | None = Field(default=None, ge=0)
    max_length: int | None = Field(default=None, ge=1)
    min_value: float | None = None
    max_value: float | None = None
    pattern: str | None = None


class ConditionalVisibilityRule(BaseModel):
    """Optional adaptive visibility rule referencing an earlier question."""

    depends_on_question_id: str
    operator: ConditionOperator = "equals"
    value: Any = None


class QuestionOption(BaseModel):
    """Choice option for radio, dropdown, multi_select, checkbox, or visual_preference."""

    value: str
    label: str
    description: str | None = None


class QuestionnaireQuestionSchema(BaseModel):
    """Validated JSON schema for a single adaptive questionnaire question."""

    id: str
    label: str = Field(..., min_length=2, max_length=240)
    description: str = Field(default="", max_length=600)
    input_type: QuestionnaireInputType
    validation_rules: QuestionValidationRules = Field(default_factory=QuestionValidationRules)
    priority: QuestionPriority = "medium"
    options: list[QuestionOption] = Field(default_factory=list)
    conditional_visibility: ConditionalVisibilityRule | None = None
    linked_finding_id: str | None = None
    allow_custom_input: bool = False


class QuestionnaireSchemaOutput(BaseModel):
    """Structured questionnaire generated from unresolved requirements."""

    title: str = Field(..., min_length=2, max_length=160)
    description: str = Field(default="", max_length=600)
    questions: list[QuestionnaireQuestionSchema] = Field(default_factory=list)


class QuestionnaireGenerateRequest(BaseModel):
    """Request to generate a personalised questionnaire for a project."""

    project_id: str
    project_title: str = Field(default="Project Clarification", max_length=160)
    project_category: str = Field(default="Web / Software Project", max_length=120)
    unresolved_requirements: list[str] = Field(default_factory=list)
    include_visual_preferences: bool = True
    persist: bool = True


class QuestionnaireUpdateRequest(BaseModel):
    """Developer edit payload for a stored questionnaire."""

    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=600)
    questions: list[QuestionnaireQuestionSchema] | None = None
    status: Literal["draft", "active", "closed"] | None = None


class QuestionnaireRecordResponse(BaseModel):
    """Stored questionnaire record returned to the developer workspace."""

    id: str
    project_id: str
    owner_id: str
    title: str
    description: str = ""
    questions: list[QuestionnaireQuestionSchema] = Field(default_factory=list)
    status: Literal["draft", "active", "closed"] = "draft"
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ClientResponseSubmitRequest(BaseModel):
    """Client submission payload via a valid expiring questionnaire token."""

    respondent_name: str = Field(default="", max_length=120)
    respondent_email: str | None = Field(default=None, max_length=254)
    answers: dict[str, Any] = Field(default_factory=dict)
    skipped_question_ids: list[str] = Field(default_factory=list)
    unanswered_question_ids: list[str] = Field(default_factory=list)


class ClientResponseRecord(BaseModel):
    """Stored client response returned to the developer workspace."""

    id: str
    questionnaire_id: str
    project_id: str
    owner_id: str
    respondent_name: str = ""
    respondent_email: str | None = None
    answers: dict[str, Any] = Field(default_factory=dict)
    submitted_at: datetime | None = None
