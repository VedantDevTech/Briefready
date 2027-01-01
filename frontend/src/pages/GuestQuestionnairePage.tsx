import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { QuestionnaireRenderer } from '@/components/questionnaire/QuestionnaireRenderer'
import {
  fetchGuestQuestionnaire,
  submitGuestQuestionnaire,
  type GuestQuestionnaireSchema,
} from '@/services/guestDemo'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function GuestQuestionnairePage() {
  const { token } = useParams()
  useDocumentTitle('Guest Demo Questionnaire')
  const [data, setData] = useState<(GuestQuestionnaireSchema & { expires_at: string }) | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Missing guest questionnaire link token.')
      return
    }
    let active = true
    setLoading(true)
    fetchGuestQuestionnaire(token)
      .then((res) => {
        if (active) {
          setData(res)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load questionnaire.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  const handleSubmit = async (payload: {
    respondent_name: string
    respondent_email: string
    answers: Record<string, unknown>
    skipped_question_ids: string[]
    unanswered_question_ids: string[]
  }) => {
    if (!token) return
    setSubmitting(true)
    setError(null)
    try {
      await submitGuestQuestionnaire(token, {
        respondent_name: payload.respondent_name,
        answers: payload.answers,
        skipped_question_ids: payload.skipped_question_ids,
        unanswered_question_ids: payload.unanswered_question_ids,
      })
      setSubmitted(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit response.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
        Loading demo questionnaire…
      </div>
    )
  }

  if (submitted) {
    return (
      <Card className="shadow-card">
        <CardContent className="flex flex-col items-center py-12 text-center">
          <CheckCircle2 className="mb-3 h-10 w-10 text-confirmed" />
          <h1 className="text-xl font-semibold text-foreground">Response recorded</h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Your answers were saved temporarily for the originating Guest Demo session. Switch back
            to the demo tab and click <strong>Sync client responses</strong> to update the brief.
          </p>
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <div role="alert" className="flex items-start gap-2 rounded-md border border-missing-border bg-missing-bg px-4 py-4 text-sm text-missing-foreground">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{error ?? 'This guest demo link is invalid or expired.'}</span>
      </div>
    )
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="space-y-2 border-b border-border pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-xl">{data.title}</CardTitle>
          <Badge variant="primary">Guest Demo (auto-expires)</Badge>
        </div>
        {data.description && <CardDescription>{data.description}</CardDescription>}
      </CardHeader>
      <CardContent className="pt-6">
        <QuestionnaireRenderer
          questions={data.questions}
          submitting={submitting}
          onSubmit={handleSubmit}
        />
      </CardContent>
    </Card>
  )
}
