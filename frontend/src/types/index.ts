export type RequirementStatus = 'confirmed' | 'unclear' | 'missing'

export type RequirementProvenance = 'client_message' | 'client_answer' | 'ai_suggestion'

export type ProjectWorkflowStatus =
  | 'draft'
  | 'analysing'
  | 'awaiting_client'
  | 'in_review'
  | 'approved_locked'

export interface EvidenceSpan {
  quote: string
  startChar?: number
  endChar?: number
}

export interface RequirementItem {
  id: string
  category: string
  statement: string
  status: RequirementStatus
  provenance: RequirementProvenance
  evidence: EvidenceSpan[]
  toBeConfirmed?: boolean
  rationale?: string
}

export type QuestionnaireFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'budget'
  | 'date'
  | 'radio'
  | 'checkbox'
  | 'dropdown'
  | 'color'
  | 'visual_preference'
  | 'reference_url'

export interface QuestionnaireQuestion {
  id: string
  prompt: string
  type: QuestionnaireFieldType
  required: boolean
  priority: 'high' | 'medium' | 'low'
  linkedRequirementId?: string
  options?: string[]
  conditionalHint?: string
}

export interface ProjectSummary {
  id: string
  title: string
  clientName: string
  sourceChannel: 'whatsapp' | 'email' | 'public_profile' | 'other'
  status: ProjectWorkflowStatus
  readinessScore: number | null
  confirmedCount: number
  unclearCount: number
  missingCount: number
  updatedAt: string
  isIllustrative?: boolean
}

export interface DeveloperProfile {
  handle: string
  displayName: string
  headline: string
  bio: string
  specialties: string[]
  externalLinks: { label: string; url: string }[]
}

export interface ApiHealthResponse {
  status: 'ok'
  service: string
  version: string
  environment: string
  phase: string
  timestamp: string
}
