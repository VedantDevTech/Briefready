import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  Loader2,
  MessageSquareText,
  Plus,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { fetchApiHealth } from '@/services/api'
import {
  fetchDashboardStats,
  listProjects,
  type DashboardStats,
  type ProjectRecord,
} from '@/services/projects'
import type { ApiHealthResponse, ProjectWorkflowStatus } from '@/types'

const STATUS_LABELS: Record<ProjectWorkflowStatus, string> = {
  draft: 'Draft',
  analysing: 'Analysing',
  awaiting_client: 'Awaiting client',
  in_review: 'In review',
  approved_locked: 'Approved & locked',
}

export function OverviewPage() {
  useDocumentTitle('Overview')
  const { user } = useAuth()
  const displayName =
    (user?.user_metadata?.full_name as string | undefined)?.trim() ||
    (user?.user_metadata?.display_name as string | undefined)?.trim() ||
    ''
  const welcomeTitle = displayName ? `Welcome, ${displayName}` : 'Overview'
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentProjects, setRecentProjects] = useState<ProjectRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [health, setHealth] = useState<ApiHealthResponse | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([fetchDashboardStats(), listProjects()])
      .then(([nextStats, projects]) => {
        if (!active) return
        setStats(nextStats)
        setRecentProjects(projects.slice(0, 5))
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : 'Unable to load workspace statistics.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const controller = new AbortController()
    fetchApiHealth(controller.signal)
      .then((data) => {
        if (active) {
          setHealth(data)
          setHealthError(null)
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return
        if (active) setHealthError('Backend API unreachable at configured VITE_API_BASE_URL.')
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title={welcomeTitle}
        description="Live summary of your BriefReady projects, responses, and scope readiness."
        actions={
          <Link to="/app/projects" className={buttonVariants({ variant: 'default', size: 'sm' })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Manage Projects
          </Link>
        }
      />

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Live DB-backed statistics */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="shadow-subtle">
              <CardContent className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                Loading…
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="shadow-subtle">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Total Projects</span>
                <FolderKanban className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                {stats?.total_projects ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {stats?.draft_count ?? 0} draft &middot; {stats?.in_review_count ?? 0} in review
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-subtle">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Awaiting Client</span>
                <MessageSquareText className="h-4 w-4 text-unclear" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                {stats?.awaiting_client_count ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {stats?.questionnaire_responses_count ?? 0} responses received
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-subtle">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Approved &amp; Locked</span>
                <CheckCircle2 className="h-4 w-4 text-confirmed" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                {stats?.approved_locked_count ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Avg readiness:{' '}
                {stats?.average_readiness_score !== null &&
                stats?.average_readiness_score !== undefined
                  ? `${stats.average_readiness_score}/100`
                  : 'N/A'}
              </p>
            </CardContent>
          </Card>

          <Card className="shadow-subtle">
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Unread Notifications</span>
                <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                {stats?.unread_notifications ?? 0}
              </p>
              <Link
                to="/app/notifications"
                className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                View alerts
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Recent projects */}
      <Card className="shadow-subtle">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              Recent Projects
            </CardTitle>
            <CardDescription className="text-xs">
              Latest updates from your stored projects
            </CardDescription>
          </div>
          <Link to="/app/projects" className="text-xs font-medium text-primary hover:underline">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-muted-foreground">Loading recent projects…</p>
          ) : recentProjects.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-background px-4 py-6 text-center text-sm text-muted-foreground">
              No projects created yet.{' '}
              <Link to="/app/projects" className="font-medium text-primary hover:underline">
                Create your first project
              </Link>
              .
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentProjects.map((project) => (
                <li
                  key={project.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/app/projects/${project.id}`}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {project.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {project.client_name || 'No client name'} &middot; Updated{' '}
                      {new Date(project.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={project.status === 'approved_locked' ? 'confirmed' : 'neutral'}>
                    {STATUS_LABELS[project.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Live backend API health */}
      <Card className="shadow-subtle">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            Backend API Health
          </CardTitle>
          {health ? (
            <Badge variant="confirmed">Connected (v{health.version})</Badge>
          ) : healthError ? (
            <Badge variant="unclear">Offline</Badge>
          ) : (
            <Badge variant="neutral">Checking…</Badge>
          )}
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {health
            ? `${health.service} (${health.environment}) responded at ${new Date(health.timestamp).toLocaleTimeString()}.`
            : healthError ?? 'Checking GET /api/health…'}
        </CardContent>
      </Card>
    </div>
  )
}
