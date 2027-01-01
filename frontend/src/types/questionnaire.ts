export type QuestionnaireInputType =
  | 'dropdown'
  | 'multi_select'
  | 'checkbox'
  | 'radio'
  | 'text'
  | 'textarea'
  | 'number'
  | 'budget'
  | 'date'
  | 'color'
  | 'visual_preference'
  | 'reference_url'
  | 'comments'

export type QuestionPriority = 'critical' | 'high' | 'medium' | 'low'
export type ConditionOperator = 'equals' | 'not_equals' | 'includes' | 'not_empty'

export interface QuestionValidationRules {
  required: boolean
  min_length?: number | null
  max_length?: number | null
  min_value?: number | null
  max_value?: number | null
  pattern?: string | null
}

export interface ConditionalVisibilityRule {
  depends_on_question_id: string
  operator: ConditionOperator
  value?: unknown
}

export interface QuestionOption {
  value: string
  label: string
  description?: string | null
}

export interface QuestionnaireQuestionSchema {
  id: string
  label: string
  description: string
  input_type: QuestionnaireInputType
  validation_rules: QuestionValidationRules
  priority: QuestionPriority
  options: QuestionOption[]
  conditional_visibility?: ConditionalVisibilityRule | null
  linked_finding_id?: string | null
  allow_custom_input?: boolean
}

export interface VisualPreferenceAnswer {
  selected_styles: string[]
  custom_suggestion: string
  reference_urls: string[]
}

export interface QuestionnaireRecord {
  id: string
  project_id: string
  owner_id: string
  title: string
  description: string
  questions: QuestionnaireQuestionSchema[]
  status: 'draft' | 'active' | 'closed'
  created_at: string
  updated_at: string
}

export interface PublicQuestionnairePayload {
  questionnaire_id: string
  title: string
  description: string
  questions: QuestionnaireQuestionSchema[]
  status: string
  expires_at: string
}

export interface ClientResponseRecord {
  id: string
  questionnaire_id: string
  project_id: string
  owner_id: string
  respondent_name: string
  respondent_email: string | null
  answers: {
    provenance?: string
    responses?: Record<string, unknown>
    skipped_question_ids?: string[]
    unanswered_question_ids?: string[]
  }
  submitted_at: string
}
