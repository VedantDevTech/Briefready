import { useParams } from 'react-router-dom'
import { CheckSquare, Lock } from 'lucide-react'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function ClientBriefReviewPage() {
  const { briefId } = useParams()
  useDocumentTitle('Client Brief Review')

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        phase="Illustrative Preview"
        title="Client brief review & ScopeLock template"
        description="Synchronised deliverables, editable acceptance criteria, export options, ScopeLock versioning, and ScopeDiff comparisons will be built in Phase 5."
      />

      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-xl">Project Scope Brief</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="neutral">Brief: {briefId ?? 'sample'}</Badge>
              <Badge variant="primary">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Draft
              </Badge>
            </div>
          </div>
          <CardDescription>
            Clients review confirmed deliverables and approve proposed acceptance criteria before
            development starts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <section className="space-y-2 rounded-md border border-border bg-background p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <CheckSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              Confirmed Deliverables Checklist (Illustrative)
            </h2>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>- Responsive services and doctor profiles pages</li>
              <li>- Online appointment request flow</li>
              <li>- Reminders scope — To be confirmed</li>
            </ul>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="secondary" disabled>
              Export Brief (Phase 5)
            </Button>
            <Button type="button" disabled>
              Approve &amp; Lock Scope (Phase 5)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
