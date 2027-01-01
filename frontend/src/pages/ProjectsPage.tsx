import { Link } from 'react-router-dom'
import { FolderKanban, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { EmptyState } from '@/components/EmptyState'
import { buttonVariants } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function ProjectsPage() {
  useDocumentTitle('Projects')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Track client enquiries, requirement readiness, and approved briefs."
        actions={
          <Link to="/app/new-analysis" className={buttonVariants({ variant: 'default', size: 'sm' })}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            New Analysis
          </Link>
        }
      />

      <PlaceholderBanner
        phase="Phase 2"
        title="Project persistence pending"
        description="Supabase PostgreSQL tables and CRUD routes will be connected in Phase 2. Below is a link to preview the Project Workspace route structure."
      />

      <EmptyState
        icon={FolderKanban}
        title="No saved projects yet"
        description="Once database storage is connected in Phase 2, every analysed client request and inbound profile enquiry will appear here."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/app/projects/sample-project"
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              Preview workspace layout
            </Link>
            <Link
              to="/brief/sample-brief"
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              Preview client brief review
            </Link>
          </div>
        }
      />
    </div>
  )
}
