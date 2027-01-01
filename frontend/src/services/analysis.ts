import type { AnalysisResponse } from '@/types/analysis'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api'

export interface RunAnalysisParams {
  original_message: string
  project_id?: string | null
  access_token: string
}

export async function runRequirementAnalysis({
  original_message,
  project_id,
  access_token,
}: RunAnalysisParams): Promise<AnalysisResponse> {
  const response = await fetch(`${API_BASE_URL}/analysis/extract`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${access_token}`,
    },
    body: JSON.stringify({
      original_message,
      project_id: project_id || null,
    }),
  })

  if (!response.ok) {
    let message = `Analysis failed with status ${response.status}.`
    try {
      const errJson = (await response.json()) as { detail?: string }
      if (errJson.detail) message = errJson.detail
    } catch {
      // Keep fallback status message
    }
    throw new Error(message)
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw new Error('Backend returned a malformed JSON response. Please retry.')
  }

  if (!data || typeof data !== 'object' || !('readiness' in data)) {
    throw new Error('Backend returned an incomplete analysis payload. Please retry.')
  }

  return data as AnalysisResponse
}
