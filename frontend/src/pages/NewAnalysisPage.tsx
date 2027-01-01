import { ShieldAlert } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function NewAnalysisPage() {
  useDocumentTitle('New Analysis')

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Analysis"
        description="Paste a raw client message to extract confirmed, unclear, and missing requirements."
      />

      <PlaceholderBanner
        phase="Phase 3"
        title="AI requirement extraction not connected yet"
        description="Google Gemini integration, EvidenceTrace highlighting, ScopeGuard, ConflictDetect, and Feasibility Check will be implemented in Phase 3. Analysis submission is disabled so no simulated output is produced."
      />

      <Card className="shadow-subtle">
        <CardHeader>
          <CardTitle>Client Request Intake</CardTitle>
          <CardDescription>
            Original pasted messages are preserved verbatim and treated as untrusted data, never
            instructions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="project-title" className="text-xs font-medium text-foreground">
                Working project title
              </label>
              <Input id="project-title" placeholder="e.g. Clinic Appointment Website" disabled />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="source-channel" className="text-xs font-medium text-foreground">
                Source channel
              </label>
              <Input id="source-channel" placeholder="WhatsApp / Email / Other" disabled />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="raw-message" className="text-xs font-medium text-foreground">
              Original client message
            </label>
            <Textarea
              id="raw-message"
              className="min-h-[160px]"
              placeholder="Paste the client's message exactly as received..."
              disabled
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldAlert className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Requires Gemini backend pipeline (Phase 3)
            </span>
            <Button type="button" disabled>
              Analyse Request (Phase 3)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
