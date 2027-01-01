import { supabase } from '@/lib/supabase'
import type {
  ClientResponseRecord,
  PublicQuestionnairePayload,
  QuestionnaireQuestionSchema,
  QuestionnaireRecord,
} from '@/types/questionnaire'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api'

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.',
    )
  }
  return supabase
}

export async function listQuestionnaires(): Promise<QuestionnaireRecord[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('questionnaires')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as QuestionnaireRecord[]
}

export async function generateQuestionnaire(params: {
  project_id: string
  project_title: string
  project_category: string
  include_visual_preferences: boolean
  access_token: string
}): Promise<QuestionnaireRecord> {
  const response = await fetch(`${API_BASE_URL}/questionnaires/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${params.access_token}`,
    },
    body: JSON.stringify({
      project_id: params.project_id,
      project_title: params.project_title,
      project_category: params.project_category,
      include_visual_preferences: params.include_visual_preferences,
      persist: true,
    }),
  })
  if (!response.ok) {
    let msg = `Generation failed with status ${response.status}.`
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as QuestionnaireRecord
}

export async function updateQuestionnaire(params: {
  questionnaire_id: string
  title: string
  description: string
  questions: QuestionnaireQuestionSchema[]
  status: 'draft' | 'active' | 'closed'
  access_token: string
}): Promise<QuestionnaireRecord> {
  const response = await fetch(`${API_BASE_URL}/questionnaires/${params.questionnaire_id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${params.access_token}`,
    },
    body: JSON.stringify({
      title: params.title,
      description: params.description,
      questions: params.questions,
      status: params.status,
    }),
  })
  if (!response.ok) {
    let msg = `Save failed with status ${response.status}.`
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as QuestionnaireRecord
}

export async function createShareToken(params: {
  project_id: string
  questionnaire_id: string
  ttl_hours?: number
  max_uses?: number
  access_token: string
}): Promise<{ access_token: string; expires_at: string }> {
  const response = await fetch(
    `${API_BASE_URL}/projects/${params.project_id}/questionnaires/${params.questionnaire_id}/tokens`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${params.access_token}`,
      },
      body: JSON.stringify({
        ttl_hours: params.ttl_hours ?? 168,
        max_uses: params.max_uses ?? 1,
      }),
    },
  )
  if (!response.ok) {
    let msg = `Token creation failed with status ${response.status}.`
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as { access_token: string; expires_at: string }
}

export async function fetchPublicQuestionnaire(
  rawToken: string,
): Promise<PublicQuestionnairePayload> {
  const response = await fetch(`${API_BASE_URL}/public/questionnaires/${encodeURIComponent(rawToken)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    let msg = 'This questionnaire link is invalid, expired, or has already been used.'
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as PublicQuestionnairePayload
}

export async function submitPublicQuestionnaire(params: {
  raw_token: string
  respondent_name: string
  respondent_email?: string
  answers: Record<string, unknown>
  skipped_question_ids: string[]
  unanswered_question_ids: string[]
}): Promise<{ response_id: string }> {
  const response = await fetch(
    `${API_BASE_URL}/public/questionnaires/${encodeURIComponent(params.raw_token)}/submit`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        respondent_name: params.respondent_name,
        respondent_email: params.respondent_email || null,
        answers: params.answers,
        skipped_question_ids: params.skipped_question_ids,
        unanswered_question_ids: params.unanswered_question_ids,
      }),
    },
  )
  if (!response.ok) {
    let msg = 'Unable to submit your responses. Please check the form and try again.'
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as { response_id: string }
}

export async function listClientResponses(): Promise<ClientResponseRecord[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('questionnaire_responses')
    .select('*')
    .order('submitted_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as ClientResponseRecord[]
}
