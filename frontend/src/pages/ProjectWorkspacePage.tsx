import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle, ClipboardList, FileCheck2, Loader2, SearchCheck } from 'lucide-react'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  getProjectById,
  updateProjectStatus,
  type ProjectRecord,
} from '@/services/projects'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { ProjectWorkflowStatus } from '@/types'

const STATUS_OPTIONS: { value: ProjectWorkflowStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'analysing', label: 'Analysing' },
  { value: 'awaiting_client', label: 'Awaiting client' },
  { value: 'in_review', label: 'In review' },
  { value: 'approved_locked', label: 'Approved & locked' },
]

export function ProjectWorkspacePage() {
  const { projectId } = useParams()
  useDocumentTitle('Project Workspace')

  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  useEffect(() => {
    if (!projectId) {
      setLoading(false)
      setError('Missing project ID.')
      return
    }
    let active = true
    setLoading(true)
    getProjectById(projectId)
      .then((row) => {
        if (!active) return
        setProject(row)
        setError(row ? null : 'Project not found or you do not have access.')
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load project.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [projectId])

  const handleStatusChange = async (nextStatus: ProjectWorkflowStatus) => {
    if (!project) return
    setUpdatingStatus(true)
    setError(null)
    try {
      const updated = await updateProjectStatus(project.id, nextStatus)
      setProject(updated)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update status.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        Loading project workspace…
      </div>
    )
  }

  if (error || !project) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{error ?? 'Project not found.'}</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-subtle">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg">{project.title}</CardTitle>
            <CardDescription>
              {project.client_name || 'No client name'} &middot; Channel:{' '}
              {project.source_channel.replace('_', ' ')}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="neutral">
              Readiness:{' '}
              {project.readiness_score !== null ? `${project.readiness_score}/100` : 'Pending'}
            </Badge>
            <select
              aria-label="Project status"
              value={project.status}
              disabled={updatingStatus}
              onChange={(e) => handleStatusChange(e.target.value as ProjectWorkflowStatus)}
              className="h-9 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-60"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="shadow-subtle lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SearchCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              Original Client Request
            </CardTitle>
            <CardDescription>Preserved verbatim from project creation</CardDescription>
          </CardHeader>
          <CardContent>
            {project.original_message ? (
              <p className="whitespace-pre-wrap rounded-md border border-border bg-background p-4 text-sm leading-relaxed text-foreground">
                {project.original_message}
              </p>
            ) : (
              <p className="rounded-md border border-dashed border-border bg-background p-4 text-sm text-muted-foreground">
                No original client message stored yet.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-6">
          <PlaceholderBanner
            phase="Phase 3–5"
            title="AI analysis, questionnaires & briefs pending"
            description="Requirement extraction (EvidenceTrace), adaptive questionnaires, and ScopeLock brief versions will populate this workspace in Phases 3–5."
          />

          <Card className="shadow-subtle">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
                Smart Questionnaire
              </CardTitle>
              <CardDescription>
                Secure expiring client access tokens are supported in the database schema and API.
                Form generation connects in Phase 4.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="shadow-subtle">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Brief Versions &amp; Approvals
              </CardTitle>
              <CardDescription>
                Editable deliverables, acceptance criteria, ScopeLock, and ScopeDiff connect in
                Phase 5.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    </div>
  )
}
