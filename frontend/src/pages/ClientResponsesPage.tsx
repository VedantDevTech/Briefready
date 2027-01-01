import { useEffect, useState } from 'react'
import { AlertCircle, Loader2, MessageSquareText } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/EmptyState'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { listClientResponses } from '@/services/questionnaires'
import type { ClientResponseRecord } from '@/types/questionnaire'

function formatValue(val: unknown): string {
  if (val === undefined || val === null || val === '') return 'Not provided (To be confirmed)'
  if (Array.isArray(val)) return val.join(', ')
  if (typeof val === 'object') return JSON.stringify(val)
  return String(val)
}

export function ClientResponsesPage() {
  useDocumentTitle('Client Responses')
  const [responses, setResponses] = useState<ClientResponseRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    listClientResponses()
      .then((rows) => {
        if (active) {
          setResponses(rows)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load responses.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Responses"
        description="Submitted questionnaire answers synchronised from Supabase with full provenance."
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

      {loading ? (
        <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          Loading client responses…
        </div>
      ) : responses.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No client responses received yet"
          description="Share an active questionnaire link from the Questionnaires page to collect structured client answers."
        />
      ) : (
        <div className="space-y-4">
          {responses.map((resp) => {
            const answerMap = resp.answers?.responses ?? {}
            const unanswered = resp.answers?.unanswered_question_ids ?? []
            const skipped = resp.answers?.skipped_question_ids ?? []
            return (
              <Card key={resp.id} className="shadow-subtle">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-sm">
                      {resp.respondent_name || 'Unnamed client'}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="primary">Client answer</Badge>
                      <Badge variant="neutral">
                        {new Date(resp.submitted_at).toLocaleString()}
                      </Badge>
                    </div>
                  </div>
                  {resp.respondent_email && (
                    <CardDescription className="text-xs">{resp.respondent_email}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="space-y-2 text-xs">
                    {Object.entries(answerMap).map(([key, val]) => (
                      <li key={key} className="rounded-sm border border-border bg-background p-2.5">
                        <span className="font-semibold text-muted-foreground">{key}:</span>{' '}
                        <span className="text-foreground">{formatValue(val)}</span>
                      </li>
                    ))}
                  </ul>
                  {(unanswered.length > 0 || skipped.length > 0) && (
                    <p className="text-xs text-muted-foreground">
                      Unanswered (remains To be confirmed): {unanswered.length} &middot;
                      Conditionally skipped: {skipped.length}
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
