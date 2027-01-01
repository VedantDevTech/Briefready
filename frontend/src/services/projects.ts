import { supabase } from '@/lib/supabase'
import type { ProjectWorkflowStatus } from '@/types'

export type ProjectSourceChannel = 'whatsapp' | 'email' | 'public_profile' | 'other'

export interface ProjectRecord {
  id: string
  owner_id: string
  title: string
  client_name: string
  client_email: string | null
  source_channel: ProjectSourceChannel
  original_message: string
  status: ProjectWorkflowStatus
  readiness_score: number | null
  created_at: string
  updated_at: string
}

export interface CreateProjectInput {
  title: string
  client_name: string
  client_email?: string
  source_channel: ProjectSourceChannel
  original_message: string
}

export interface DashboardStats {
  total_projects: number
  draft_count: number
  analysing_count: number
  awaiting_client_count: number
  in_review_count: number
  approved_locked_count: number
  average_readiness_score: number | null
  unread_notifications: number
  questionnaire_responses_count: number
}

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.',
    )
  }
  return supabase
}

export async function listProjects(statusFilter?: ProjectWorkflowStatus): Promise<ProjectRecord[]> {
  const client = requireClient()
  let query = client.from('projects').select('*').order('updated_at', { ascending: false })
  if (statusFilter) {
    query = query.eq('status', statusFilter)
  }
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as ProjectRecord[]
}

export async function getProjectById(projectId: string): Promise<ProjectRecord | null> {
  const client = requireClient()
  const { data, error } = await client
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as ProjectRecord | null
}

export async function createProject(ownerId: string, input: CreateProjectInput): Promise<ProjectRecord> {
  const client = requireClient()
  const { data, error } = await client
    .from('projects')
    .insert({
      owner_id: ownerId,
      title: input.title.trim(),
      client_name: input.client_name.trim(),
      client_email: input.client_email?.trim() || null,
      source_channel: input.source_channel,
      original_message: input.original_message,
      status: 'draft',
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as ProjectRecord
}

export async function updateProjectStatus(
  projectId: string,
  status: ProjectWorkflowStatus,
): Promise<ProjectRecord> {
  const client = requireClient()
  const { data, error } = await client
    .from('projects')
    .update({ status })
    .eq('id', projectId)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as ProjectRecord
}

export async function deleteProject(projectId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('projects').delete().eq('id', projectId)
  if (error) throw new Error(error.message)
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const client = requireClient()
  const [projectsRes, notificationsRes, responsesRes] = await Promise.all([
    client.from('projects').select('id, status, readiness_score'),
    client.from('notifications').select('id', { count: 'exact', head: true }).eq('is_read', false),
    client.from('questionnaire_responses').select('id', { count: 'exact', head: true }),
  ])

  if (projectsRes.error) throw new Error(projectsRes.error.message)
  if (notificationsRes.error) throw new Error(notificationsRes.error.message)
  if (responsesRes.error) throw new Error(responsesRes.error.message)

  const projects = (projectsRes.data ?? []) as {
    id: string
    status: ProjectWorkflowStatus
    readiness_score: number | null
  }[]

  const counts: Record<ProjectWorkflowStatus, number> = {
    draft: 0,
    analysing: 0,
    awaiting_client: 0,
    in_review: 0,
    approved_locked: 0,
  }
  const scores: number[] = []
  for (const p of projects) {
    if (p.status in counts) counts[p.status] += 1
    if (typeof p.readiness_score === 'number') scores.push(p.readiness_score)
  }

  return {
    total_projects: projects.length,
    draft_count: counts.draft,
    analysing_count: counts.analysing,
    awaiting_client_count: counts.awaiting_client,
    in_review_count: counts.in_review,
    approved_locked_count: counts.approved_locked,
    average_readiness_score:
      scores.length > 0
        ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
        : null,
    unread_notifications: notificationsRes.count ?? 0,
    questionnaire_responses_count: responsesRes.count ?? 0,
  }
}
