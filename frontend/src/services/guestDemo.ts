import type { AnalysisResponse } from '@/types/analysis'
import type { QuestionnaireQuestionSchema } from '@/types/questionnaire'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api'

export interface GuestQuestionnaireSchema {
  title: string
  description: string
  questions: QuestionnaireQuestionSchema[]
}

export async function runGuestDemoAnalysis(originalMessage: string): Promise<AnalysisResponse> {
  const response = await fetch(`${API_BASE_URL}/demo/analyse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ original_message: originalMessage }),
  })
  if (!response.ok) {
    let msg = `Guest analysis failed (status ${response.status}).`
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as AnalysisResponse
}

export async function runGuestDemoQuestionnaire(params: {
  project_title: string
  project_category: string
  unresolved_requirements: string[]
}): Promise<GuestQuestionnaireSchema> {
  const response = await fetch(`${API_BASE_URL}/demo/questionnaire`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      ...params,
      include_visual_preferences: true,
    }),
  })
  if (!response.ok) {
    let msg = `Questionnaire generation failed (status ${response.status}).`
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as GuestQuestionnaireSchema
}
