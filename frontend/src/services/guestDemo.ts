import type { AnalysisResponse } from '@/types/analysis'
import type { QuestionnaireQuestionSchema } from '@/types/questionnaire'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api'

export interface GuestQuestionnaireSchema {
  title: string
  description: string
  questions: QuestionnaireQuestionSchema[]
}

export interface GuestShareBundle {
  share_token: string
  owner_secret: string
  expires_at: string
  storage_mode?: 'supabase' | 'memory'
}

export interface GuestSyncedBriefResponse {
  brief: {
    summary: string
    content: {
      confirmed_scope: string
      features: string[]
      design_preferences: string
      budget: string
      deadline: string
      responsibilities: string
      unresolved_decisions: string[]
    }
    deliverables: Array<{
      id: string
      title: string
      completed: boolean
      confirmed: boolean
      provenance: string
    }>
    acceptance_criteria: string[]
  }
  responses: GuestSubmittedResponse[]
  response_count: number
}

export interface GuestSubmittedResponse {
  respondent_name: string
  submitted_at: string
  answers: {
    provenance?: string
    responses?: Record<string, unknown>
    skipped_question_ids?: string[]
    unanswered_question_ids?: string[]
  }
}

async function parseErr(resp: Response, fallback: string): Promise<string> {
  try {
    const j = (await resp.json()) as { detail?: string }
    if (j.detail) {
      if (/expecting property name|jsondecodeerror|unterminated string/i.test(j.detail)) {
        return 'BriefReady could not structure the AI response. Your original request is preserved — please retry.'
      }
      return j.detail
    }
  } catch {
    // Keep fallback
  }
  return fallback
}

export async function runGuestDemoAnalysis(originalMessage: string): Promise<AnalysisResponse> {
  const response = await fetch(`${API_BASE_URL}/demo/analyse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ original_message: originalMessage }),
  })
  if (!response.ok) throw new Error(await parseErr(response, `Guest analysis failed (${response.status}).`))
  return (await response.json()) as AnalysisResponse
}

export async function runGuestDemoQuestionnaire(params: {
  project_title: string
  project_category: string
  original_message?: string
  confirmed_requirements?: string[]
  unresolved_requirements: string[]
  contradictions?: string[]
}): Promise<GuestQuestionnaireSchema> {
  const response = await fetch(`${API_BASE_URL}/demo/questionnaire`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      ...params,
      include_visual_preferences: true,
    }),
  })
  if (!response.ok) throw new Error(await parseErr(response, `Questionnaire generation failed (${response.status}).`))
  return (await response.json()) as GuestQuestionnaireSchema
}

export async function createGuestShareLink(
  questionnaire: GuestQuestionnaireSchema,
): Promise<GuestShareBundle> {
  const response = await fetch(`${API_BASE_URL}/demo/questionnaire/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(questionnaire),
  })
  if (!response.ok) throw new Error(await parseErr(response, `Failed to create shareable link (${response.status}).`))
  return (await response.json()) as GuestShareBundle
}

export async function fetchGuestQuestionnaire(shareToken: string): Promise<
  GuestQuestionnaireSchema & { expires_at: string; remaining_uses: number }
> {
  const response = await fetch(`${API_BASE_URL}/demo/q/${encodeURIComponent(shareToken)}`, {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error(await parseErr(response, 'Guest questionnaire link is invalid or expired.'))
  return (await response.json()) as GuestQuestionnaireSchema & { expires_at: string; remaining_uses: number }
}

export async function submitGuestQuestionnaire(
  shareToken: string,
  payload: {
    respondent_name: string
    answers: Record<string, unknown>
    skipped_question_ids: string[]
    unanswered_question_ids: string[]
  },
): Promise<{ status: string; submitted_at: string }> {
  const response = await fetch(`${API_BASE_URL}/demo/q/${encodeURIComponent(shareToken)}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(await parseErr(response, 'Failed to submit demo questionnaire.'))
  return (await response.json()) as { status: string; submitted_at: string }
}

export async function fetchGuestResponses(
  shareToken: string,
  ownerSecret: string,
): Promise<GuestSubmittedResponse[]> {
  const response = await fetch(`${API_BASE_URL}/demo/q/${encodeURIComponent(shareToken)}/responses`, {
    headers: {
      Accept: 'application/json',
      'X-Demo-Owner-Secret': ownerSecret,
    },
  })
  if (!response.ok) throw new Error(await parseErr(response, 'Unable to fetch guest responses.'))
  const data = (await response.json()) as { responses?: GuestSubmittedResponse[] }
  return data.responses ?? []
}

export async function syncGuestBrief(
  shareToken: string,
  ownerSecret: string,
  payload: {
    project_title: string
    findings: Array<Record<string, unknown>>
  },
): Promise<GuestSyncedBriefResponse> {
  const response = await fetch(`${API_BASE_URL}/demo/q/${encodeURIComponent(shareToken)}/sync-brief`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Demo-Owner-Secret': ownerSecret,
    },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(await parseErr(response, 'Unable to synchronise guest brief.'))
  return (await response.json()) as GuestSyncedBriefResponse
}
