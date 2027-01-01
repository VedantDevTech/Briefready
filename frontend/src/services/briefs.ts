import type {
  BriefContent,
  BriefVersionRecord,
  DeliverableCheckItem,
  PublicBriefPayload,
  ScopeDiffResponse,
} from '@/types/brief'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api'

async function parseError(response: Response, fallback: string): Promise<string> {
  try {
    const json = (await response.json()) as { detail?: string }
    if (json.detail) return json.detail
  } catch {
    // Keep fallback
  }
  return fallback
}

export async function listBriefVersions(
  projectId: string,
  accessToken: string,
): Promise<BriefVersionRecord[]> {
  const resp = await fetch(`${API_BASE_URL}/projects/${projectId}/briefs`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Unable to load brief versions.'))
  return (await resp.json()) as BriefVersionRecord[]
}

export async function createBriefVersion(
  projectId: string,
  accessToken: string,
  payload: {
    summary: string
    content: BriefContent
    deliverables: DeliverableCheckItem[]
    acceptance_criteria: string[]
  },
): Promise<BriefVersionRecord> {
  const resp = await fetch(`${API_BASE_URL}/projects/${projectId}/briefs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Unable to create brief version.'))
  return (await resp.json()) as BriefVersionRecord
}

export async function syncBriefFromResponses(
  projectId: string,
  accessToken: string,
): Promise<BriefVersionRecord> {
  const resp = await fetch(`${API_BASE_URL}/projects/${projectId}/briefs/sync-from-responses`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Unable to sync brief from client responses.'))
  return (await resp.json()) as BriefVersionRecord
}

export async function updateBriefVersion(
  projectId: string,
  briefId: string,
  accessToken: string,
  payload: {
    summary?: string
    content?: BriefContent
    deliverables?: DeliverableCheckItem[]
    acceptance_criteria?: string[]
    status?: 'draft' | 'in_review'
  },
): Promise<BriefVersionRecord> {
  const resp = await fetch(`${API_BASE_URL}/projects/${projectId}/briefs/${briefId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Unable to update brief version.'))
  return (await resp.json()) as BriefVersionRecord
}

export async function fetchScopeDiff(
  projectId: string,
  fromVersion: number,
  toVersion: number,
  accessToken: string,
): Promise<ScopeDiffResponse> {
  const resp = await fetch(
    `${API_BASE_URL}/projects/${projectId}/briefs/diff?from_version=${fromVersion}&to_version=${toVersion}`,
    {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
    },
  )
  if (!resp.ok) throw new Error(await parseError(resp, 'Unable to compute ScopeDiff.'))
  return (await resp.json()) as ScopeDiffResponse
}

export async function createBriefReviewToken(
  projectId: string,
  briefId: string,
  accessToken: string,
  ttlHours = 168,
): Promise<{ access_token: string; expires_at: string }> {
  const resp = await fetch(`${API_BASE_URL}/projects/${projectId}/briefs/${briefId}/tokens`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ ttl_hours: ttlHours }),
  })
  if (!resp.ok) throw new Error(await parseError(resp, 'Unable to generate client review link.'))
  return (await resp.json()) as { access_token: string; expires_at: string }
}

export async function fetchPublicBrief(rawToken: string): Promise<PublicBriefPayload> {
  const resp = await fetch(`${API_BASE_URL}/public/briefs/${encodeURIComponent(rawToken)}`, {
    headers: { Accept: 'application/json' },
  })
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Brief review link is invalid, expired, or revoked.'))
  }
  return (await resp.json()) as PublicBriefPayload
}

export async function submitPublicBriefDecision(
  rawToken: string,
  payload: {
    approver_name: string
    approver_email: string
    decision: 'approved' | 'changes_requested'
    comments: string
  },
): Promise<{ approval_id: string; decision: string; is_locked: boolean }> {
  const resp = await fetch(
    `${API_BASE_URL}/public/briefs/${encodeURIComponent(rawToken)}/decision`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    },
  )
  if (!resp.ok) throw new Error(await parseError(resp, 'Unable to submit brief decision.'))
  return (await resp.json()) as { approval_id: string; decision: string; is_locked: boolean }
}

export function briefToMarkdown(title: string, brief: BriefVersionRecord): string {
  const c = brief.content
  const lines = [
    `# ${title} — Brief v${brief.version_number}${brief.is_locked ? ' (ScopeLocked Approved)' : ''}`,
    '',
    brief.summary ? `> ${brief.summary}` : '',
    '',
    '## Confirmed Project Scope',
    c.confirmed_scope || 'To be confirmed.',
    '',
    '## Features',
    ...(c.features?.length ? c.features.map((f) => `- ${f}`) : ['- To be confirmed']),
    '',
    '## Deliverables Checklist',
    ...(brief.deliverables?.length
      ? brief.deliverables.map((d) => `- [${d.completed ? 'x' : ' '}] ${d.title}`)
      : ['- To be confirmed']),
    '',
    '## Design Preferences',
    c.design_preferences || 'To be confirmed.',
    '',
    '## Budget & Timeline',
    `- **Budget**: ${c.budget || 'To be confirmed'}`,
    `- **Deadline**: ${c.deadline || 'To be confirmed'}`,
    '',
    '## Responsibilities',
    c.responsibilities || 'To be confirmed.',
    '',
    '## Acceptance Criteria',
    ...(brief.acceptance_criteria?.length
      ? brief.acceptance_criteria.map((a) => `- ${a}`)
      : ['- To be confirmed']),
    '',
    '## Unresolved Decisions',
    ...(c.unresolved_decisions?.length
      ? c.unresolved_decisions.map((u) => `- ${u}`)
      : ['- None recorded']),
  ]
  return lines.join('\n')
}
