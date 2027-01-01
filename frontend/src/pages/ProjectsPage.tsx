import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertCircle,
  FolderKanban,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/EmptyState'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  createProject,
  deleteProject,
  listProjects,
  updateProjectStatus,
  type ProjectRecord,
  type ProjectSourceChannel,
} from '@/services/projects'
import type { ProjectWorkflowStatus } from '@/types'

const createProjectSchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters').max(160),
  client_name: z.string().max(120).default(''),
  client_email: z.string().email('Enter a valid email').or(z.literal('')).optional(),
  source_channel: z.enum(['whatsapp', 'email', 'public_profile', 'other']).default('other'),
  original_message: z.string().max(20000).default(''),
})

type CreateProjectValues = z.infer<typeof createProjectSchema>

const STATUS_OPTIONS: { value: ProjectWorkflowStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'analysing', label: 'Analysing' },
  { value: 'awaiting_client', label: 'Awaiting client' },
  { value: 'in_review', label: 'In review' },
  { value: 'approved_locked', label: 'Approved & locked' },
]

export function ProjectsPage() {
  useDocumentTitle('Projects')
  const { user } = useAuth()
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<ProjectWorkflowStatus | 'all'>('all')
  const [mutatingId, setMutatingId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      title: '',
      client_name: '',
      client_email: '',
      source_channel: 'whatsapp',
      original_message: '',
    },
  })

  const loadProjects = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listProjects(statusFilter === 'all' ? undefined : statusFilter)
      setProjects(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load projects.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    loadProjects()
  }, [loadProjects])

  const onCreate = async (values: CreateProjectValues) => {
    if (!user) return
    setError(null)
    try {
      const created = await createProject(user.id, {
        title: values.title,
        client_name: values.client_name,
        client_email: values.client_email || undefined,
        source_channel: values.source_channel as ProjectSourceChannel,
        original_message: values.original_message,
      })
      setProjects((prev) => [created, ...prev])
      reset()
      setShowCreateForm(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create project.')
    }
  }

  const handleStatusChange = async (projectId: string, nextStatus: ProjectWorkflowStatus) => {
    setMutatingId(projectId)
    setError(null)
    try {
      const updated = await updateProjectStatus(projectId, nextStatus)
      setProjects((prev) => prev.map((p) => (p.id === projectId ? updated : p)))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update project status.')
    } finally {
      setMutatingId(null)
    }
  }

  const handleDelete = async (projectId: string, title: string) => {
    const confirmed = window.confirm(`Delete project "${title}"? This action cannot be undone.`)
    if (!confirmed) return
    setMutatingId(projectId)
    setError(null)
    try {
      await deleteProject(projectId)
      setProjects((prev) => prev.filter((p) => p.id !== projectId))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete project.')
    } finally {
      setMutatingId(null)
    }
  }

  const filteredProjects = projects.filter((p) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      p.title.toLowerCase().includes(q) ||
      p.client_name.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Create, manage, and update workflow statuses for your client projects."
        actions={
          <Button
            type="button"
            size="sm"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Project
              </>
            )}
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {showCreateForm && (
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Create a New Project</CardTitle>
            <CardDescription>
              Paste the client&apos;s original message verbatim. It will be saved securely under
              your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit(onCreate)} noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="proj-title" className="text-xs font-medium text-foreground">
                    Project title *
                  </label>
                  <Input
                    id="proj-title"
                    placeholder="e.g. Dental Clinic Website"
                    {...register('title')}
                  />
                  {errors.title && (
                    <p className="text-xs text-missing-foreground">{errors.title.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="proj-channel" className="text-xs font-medium text-foreground">
                    Source channel
                  </label>
                  <select
                    id="proj-channel"
                    className="flex h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    {...register('source_channel')}
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                    <option value="public_profile">Public Profile</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="proj-client" className="text-xs font-medium text-foreground">
                    Client name
                  </label>
                  <Input
                    id="proj-client"
                    placeholder="Dr. Rao"
                    {...register('client_name')}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="proj-email" className="text-xs font-medium text-foreground">
                    Client email (optional)
                  </label>
                  <Input
                    id="proj-email"
                    type="email"
                    placeholder="client@example.com"
                    {...register('client_email')}
                  />
                  {errors.client_email && (
                    <p className="text-xs text-missing-foreground">{errors.client_email.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="proj-message" className="text-xs font-medium text-foreground">
                  Original client message
                </label>
                <Textarea
                  id="proj-message"
                  className="min-h-[120px]"
                  placeholder="Paste the client message exactly as received..."
                  {...register('original_message')}
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Creating…
                    </>
                  ) : (
                    'Create Project'
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Status filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by project or client…"
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter projects by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ProjectWorkflowStatus | 'all')}
          className="h-10 rounded-sm border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Project list */}
      {loading ? (
        <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          Loading projects…
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create your first project to store a client request and manage its requirement workflow.'
              : 'Try adjusting your search query or status filter.'
          }
          action={
            projects.length === 0 ? (
              <Button type="button" size="sm" onClick={() => setShowCreateForm(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Project
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredProjects.map((project) => (
            <Card key={project.id} className="shadow-subtle">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/projects/${project.id}`}
                      className="text-sm font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {project.title}
                    </Link>
                    <Badge variant="neutral">{project.source_channel.replace('_', ' ')}</Badge>
                    {project.readiness_score !== null && (
                      <Badge variant="primary">Readiness: {project.readiness_score}/100</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {project.client_name || 'No client name'} &middot; Updated{' '}
                    {new Date(project.updated_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label={`Status for ${project.title}`}
                    value={project.status}
                    disabled={mutatingId === project.id}
                    onChange={(e) =>
                      handleStatusChange(project.id, e.target.value as ProjectWorkflowStatus)
                    }
                    className="h-9 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-60"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={mutatingId === project.id}
                    aria-label={`Delete ${project.title}`}
                    onClick={() => handleDelete(project.id, project.title)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground hover:text-missing" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
