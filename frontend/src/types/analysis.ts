export type FindingStatus = 'confirmed' | 'unclear' | 'missing'
export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low'
export type SupportStatus = 'supported' | 'weak_support' | 'unsupported' | 'not_found'
export type ReadinessBand = 'not_ready' | 'early_draft' | 'needs_clarification' | 'mostly_ready'

export interface EvidenceTraceItem {
  quote: string
  verified: boolean
  start_char: number | null
  end_char: number | null
  match_method: 'exact' | 'normalized' | 'unverified'
  support_status: SupportStatus
  support_reason: string | null
}

export interface AnalysisFinding {
  id: string
  category: string
  statement: string
  status: FindingStatus
  provenance: 'client_message' | 'client_answer' | 'ai_suggestion'
  evidence: EvidenceTraceItem[]
  to_be_confirmed: boolean
  critical_blocker: boolean
  downgraded_from: FindingStatus | null
  scope_guard_note: string | null
}

export interface ContradictionItem {
  id: string
  summary: string
  severity: SeverityLevel
  evidence_a: string
  evidence_b: string
  evidence_a_verified: boolean
  evidence_b_verified: boolean
  resolution_question: string
  source: 'ai' | 'conflict_detect_rule'
}

export interface FeasibilityWarningItem {
  id: string
  category: string
  severity: SeverityLevel
  warning: string
  evidence_quote: string | null
  evidence_verified: boolean
  recommendation: string
}

export interface ClarificationQuestionItem {
  id: string
  priority_rank: number
  priority_tier: SeverityLevel
  category: string
  question: string
  rationale: string
  linked_finding_id: string | null
  suggested_input_type: string
  is_critical_blocker: boolean
}

export interface DeliverableItem {
  id: string
  statement: string
  status: 'confirmed' | 'to_be_confirmed'
  evidence_quotes: string[]
  evidence_verified: boolean
  provenance: 'client_message' | 'client_answer' | 'ai_suggestion'
}

export interface AcceptanceCriterionItem {
  id: string
  statement: string
  status: 'proposed'
  requires_human_approval: boolean
  linked_deliverable_id: string | null
}

export interface ReadinessCategoryScore {
  category: string
  label: string
  score: number
  weight: number
  status: 'strong' | 'partial' | 'weak' | 'missing' | 'blocked'
  note: string
}

export interface ReadinessBreakdown {
  score: number
  band: ReadinessBand
  critical_blockers_count: number
  unresolved_critical_blockers: string[]
  categories: ReadinessCategoryScore[]
  disclaimer: string
}

export interface ValidationSummary {
  total_quotes_checked: number
  verified_quotes: number
  unverified_quotes_rejected: number
  scope_guard_downgrades: number
  rule_conflicts_added: number
}

export interface AnalysisResponse {
  detected_language: string
  project_objective: string
  project_category: string
  original_message: string
  confirmed_requirements: AnalysisFinding[]
  unclear_requirements: AnalysisFinding[]
  missing_requirements: AnalysisFinding[]
  contradictions: ContradictionItem[]
  feasibility_warnings: FeasibilityWarningItem[]
  clarification_questions: ClarificationQuestionItem[]
  confirmed_deliverables: DeliverableItem[]
  proposed_acceptance_criteria: AcceptanceCriterionItem[]
  readiness: ReadinessBreakdown
  validation_summary: ValidationSummary
  prompt_injection_signals: string[]
  persisted_to_project_id: string | null
  analysed_at: string
}
