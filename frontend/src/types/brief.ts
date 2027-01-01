export type BriefStatus = 'draft' | 'in_review' | 'approved' | 'superseded'

export interface DeliverableCheckItem {
  id: string
  title: string
  completed: boolean
  confirmed: boolean
  provenance: 'client_message' | 'client_answer' | 'ai_suggestion' | 'developer_edit'
}

export interface BriefContent {
  confirmed_scope: string
  features: string[]
  design_preferences: string
  budget: string
  deadline: string
  responsibilities: string
  unresolved_decisions: string[]
}

export interface BriefVersionRecord {
  id: string
  project_id: string
  owner_id: string
  version_number: number
  summary: string
  content: BriefContent
  deliverables: DeliverableCheckItem[]
  acceptance_criteria: string[]
  status: BriefStatus
  is_locked: boolean
  locked_at: string | null
  created_at: string
  updated_at: string
}

export interface DiffChangeItem {
  section: string
  change_type: 'added' | 'removed' | 'modified'
  before?: string | null
  after?: string | null
}

export interface ScopeDiffResponse {
  from_version: number
  to_version: number
  changes: DiffChangeItem[]
  impact_flags: string[]
  disclaimer: string
}

export interface PublicBriefPayload {
  brief_version_id: string
  project_id: string
  project_title: string
  version_number: number
  summary: string
  content: BriefContent
  deliverables: DeliverableCheckItem[]
  acceptance_criteria: string[]
  status: BriefStatus
  is_locked: boolean
  locked_at: string | null
  expires_at: string
}
