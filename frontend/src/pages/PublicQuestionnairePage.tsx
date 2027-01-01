import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { QuestionnaireRenderer } from '@/components/questionnaire/QuestionnaireRenderer'
import {
  fetchPublicQuestionnaire,
  submitPublicQuestionnaire,
} from '@/services/questionnaires'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { PublicQuestionnairePayload } from '@/types/questionnaire'

export function PublicQuestionnairePage() {
  const { token } = useParams()
  useDocumentTitle('Client Questionnaire')
  const [payload, setPayload] = useState<PublicQuestionnairePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submittedId, setSubmittedId] = useState<string | null>(null)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Missing questionnaire link token.')
      return
    }
    let active = true
    setLoading(true)
    fetchPublicQuestionnaire(token)
      .then((data) => {
        if (!active) return
        setPayload(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load questionnaire.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  const handleSubmit = async (data: {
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
      const resp = await submitPublicQuestionnaire({
        raw_token: token,
        ...data,
      })
      setSubmittedId(resp.response_id)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit questionnaire.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        Loading questionnaire…
      </div>
    )
  }

  if (submittedId) {
    return (
      <Card className="shadow-card">
        <CardContent className="flex flex-col items-center py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-confirmed-bg text-confirmed">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-foreground">Thank you — responses received</h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Your answers have been sent securely to the developer. Unanswered items remain marked as
            to be confirmed.
          </p>
        </CardContent>
      </Card>
    )
  }

  if (error || !payload) {
    return (
      <Card className="shadow-card">
        <CardContent className="flex flex-col items-center py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-missing-bg text-missing">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-semibold text-foreground">Questionnaire link unavailable</h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            {error ?? 'This questionnaire link is invalid, expired, revoked, or has already been submitted.'}
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            If you still need to share project details, please ask the developer to send a new active link.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="space-y-2 border-b border-border pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-xl">{payload.title}</CardTitle>
          <Badge variant="neutral">
            Expires {new Date(payload.expires_at).toLocaleDateString()}
          </Badge>
        </div>
        {payload.description && <CardDescription>{payload.description}</CardDescription>}
      </CardHeader>
      <CardContent className="pt-6">
        <QuestionnaireRenderer
          questions={payload.questions}
          submitting={submitting}
          onSubmit={handleSubmit}
        />
      </CardContent>
    </Card>
  )
}
