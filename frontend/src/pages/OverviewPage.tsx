import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, FolderKanban, Globe, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { fetchApiHealth } from '@/services/api'
import type { ApiHealthResponse } from '@/types'

export function OverviewPage() {
  useDocumentTitle('Overview')
  const [health, setHealth] = useState<ApiHealthResponse | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetchApiHealth(controller.signal)
      .then((data) => {
        setHealth(data)
        setHealthError(null)
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return
        setHealthError('Backend API unreachable at configured VITE_API_BASE_URL.')
      })
      .finally(() => setChecking(false))

    return () => controller.abort()
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Your BriefReady workspace for turning vague client requests into verified project scopes."
        actions={
          <Link to="/app/new-analysis" className={buttonVariants({ variant: 'default', size: 'sm' })}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            New Analysis
          </Link>
        }
      />

      <PlaceholderBanner
        phase="Phase 1 Shell"
        title="Database metrics will appear in Phase 2"
        description="No project counts, client responses, or AI analyses are fabricated in this phase. Only the live FastAPI health check below queries the backend."
      />

      {/* Live API status */}
      <Card className="shadow-subtle">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
              Backend API Health
            </CardTitle>
            <CardDescription className="text-xs">
              Live check against GET /api/health
            </CardDescription>
          </div>
          {checking ? (
            <Badge variant="neutral">Checking…</Badge>
          ) : health ? (
            <Badge variant="confirmed">Connected ({health.phase})</Badge>
          ) : (
            <Badge variant="unclear">Offline</Badge>
          )}
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {checking && <p>Contacting backend service…</p>}
          {health && (
            <p>
              {health.service} v{health.version} ({health.environment}) responded at{' '}
              {new Date(health.timestamp).toLocaleString()}.
            </p>
          )}
          {healthError && (
            <p>
              {healthError} Start the backend with{' '}
              <code className="rounded bg-muted px-1 py-0.5 text-foreground">
                uvicorn app.main:app --reload --port 8000
              </code>
              .
            </p>
          )}
        </CardContent>
      </Card>

      {/* Quick navigation cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-subtle">
          <CardHeader>
            <Sparkles className="mb-1 h-4 w-4 text-primary" aria-hidden="true" />
            <CardTitle>New Analysis</CardTitle>
            <CardDescription>
              Paste a client message to run requirement extraction once Gemini integration lands.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              to="/app/new-analysis"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Open placeholder
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardHeader>
            <FolderKanban className="mb-1 h-4 w-4 text-primary" aria-hidden="true" />
            <CardTitle>Projects</CardTitle>
            <CardDescription>
              Manage active briefs, ScopeLock versions, and client review links.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              to="/app/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View projects module
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardHeader>
            <Globe className="mb-1 h-4 w-4 text-primary" aria-hidden="true" />
            <CardTitle>Public Profile</CardTitle>
            <CardDescription>
              Preview and configure your permanent client intake profile link.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              to="/u/alex-dev"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Open sample public profile
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
