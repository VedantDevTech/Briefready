import { Link, Outlet, useParams } from 'react-router-dom'
import { ArrowLeft, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export function ProjectWorkspaceLayout() {
  const { projectId } = useParams()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1">
          <Link
            to="/app/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to projects
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Project Workspace
            </h1>
            <Badge variant="neutral">ID: {projectId ?? 'sample'}</Badge>
            <Badge variant="primary">
              <Lock className="h-3 w-3" aria-hidden="true" />
              ScopeLock planned
            </Badge>
          </div>
        </div>
      </div>

      <Outlet />
    </div>
  )
}
