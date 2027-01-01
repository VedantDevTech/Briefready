import { ClipboardList, FileCheck2, SearchCheck } from 'lucide-react'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { ILLUSTRATIVE_CLIENT_MESSAGE, ILLUSTRATIVE_REQUIREMENTS } from '@/lib/illustrative-data'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function ProjectWorkspacePage() {
  useDocumentTitle('Project Workspace')

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        phase="Illustrative Layout"
        title="Project workspace shell"
        description="Below is an illustrative layout showing how source messages, EvidenceTrace findings, questionnaires, and ScopeLock briefs will be organised in Phases 3–5."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="shadow-subtle lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SearchCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              Original Client Request
            </CardTitle>
            <CardDescription>Illustrative sample — preserved verbatim</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="rounded-md border border-border bg-background p-4 text-sm leading-relaxed text-foreground">
              {ILLUSTRATIVE_CLIENT_MESSAGE}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-subtle lg:col-span-7">
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle>Requirement Intelligence</CardTitle>
              <CardDescription>
                Illustrative breakdown distinguishing confirmed, unclear, and missing items.
              </CardDescription>
            </div>
            <Badge variant="neutral">Readiness: 48 / 100</Badge>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {ILLUSTRATIVE_REQUIREMENTS.slice(0, 4).map((req) => (
                <li key={req.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="mb-1.5 flex items-center gap-2">
                    <StatusBadge status={req.status} />
                    <span className="text-xs text-muted-foreground">{req.category}</span>
                  </div>
                  <p className="font-medium text-foreground">{req.statement}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="shadow-subtle">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
              Smart Questionnaire (Phase 4)
            </CardTitle>
            <CardDescription>
              Adaptive follow-up form linked to unclear and missing findings.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-subtle">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
              ScopeLock &amp; ScopeDiff (Phase 5)
            </CardTitle>
            <CardDescription>
              Version-locked client approval and change tracking against approved scope.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  )
}
