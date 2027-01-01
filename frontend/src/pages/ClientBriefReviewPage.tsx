import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, CheckSquare, Loader2, Lock } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { fetchPublicBrief, submitPublicBriefDecision } from '@/services/briefs'
import type { PublicBriefPayload } from '@/types/brief'

export function ClientBriefReviewPage() {
  const { briefId } = useParams()
  const rawToken = briefId ?? ''
  useDocumentTitle('Client Brief Review')

  const [brief, setBrief] = useState<PublicBriefPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [approverName, setApproverName] = useState('')
  const [approverEmail, setApproverEmail] = useState('')
  const [comments, setComments] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [decisionResult, setDecisionResult] = useState<{ decision: string; is_locked: boolean } | null>(null)

  useEffect(() => {
    if (!rawToken) {
      setLoading(false)
      setError('Missing brief review token.')
      return
    }
    let active = true
    setLoading(true)
    fetchPublicBrief(rawToken)
      .then((data) => {
        if (active) {
          setBrief(data)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load project brief.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [rawToken])

  const submitDecision = async (decision: 'approved' | 'changes_requested') => {
    if (!approverName.trim() || !approverEmail.trim()) {
      setError('Please enter your name and email address before submitting your decision.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const res = await submitPublicBriefDecision(rawToken, {
        approver_name: approverName,
        approver_email: approverEmail,
        decision,
        comments,
      })
      setDecisionResult(res)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit decision.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
        Loading project brief…
      </div>
    )
  }

  if (decisionResult) {
    return (
      <Card className="shadow-card">
        <CardContent className="flex flex-col items-center py-12 text-center">
          <CheckCircle2 className="mb-3 h-10 w-10 text-confirmed" />
          <h1 className="text-xl font-semibold text-foreground">
            {decisionResult.is_locked ? 'Brief Approved & Scope Locked' : 'Change Request Sent'}
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            {decisionResult.is_locked
              ? 'This approved brief version is now permanently locked via ScopeLock. Any future edits will require a new draft version.'
              : 'Your feedback has been recorded and sent to the developer.'}
          </p>
        </CardContent>
      </Card>
    )
  }

  if (error || !brief) {
    return (
      <div role="alert" className="flex items-start gap-2 rounded-md border border-missing-border bg-missing-bg px-4 py-4 text-sm text-missing-foreground">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{error ?? 'Brief review link is invalid or expired.'}</span>
      </div>
    )
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="space-y-2 border-b border-border pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-xl">{brief.project_title} — Brief v{brief.version_number}</CardTitle>
          <Badge variant={brief.is_locked ? 'confirmed' : 'primary'}>
            <Lock className="h-3 w-3" />
            {brief.is_locked ? 'Approved & Locked' : brief.status}
          </Badge>
        </div>
        {brief.summary && <CardDescription>{brief.summary}</CardDescription>}
      </CardHeader>

      <CardContent className="space-y-5 pt-6 text-sm">
        <section className="space-y-1">
          <h2 className="font-semibold text-foreground">Confirmed Project Scope</h2>
          <p className="whitespace-pre-wrap text-muted-foreground">
            {brief.content.confirmed_scope || 'To be confirmed.'}
          </p>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-md border border-border bg-background p-3">
            <p className="text-xs font-semibold text-muted-foreground">Budget</p>
            <p className="mt-1 font-medium text-foreground">{brief.content.budget || 'To be confirmed'}</p>
          </div>
          <div className="rounded-md border border-border bg-background p-3">
            <p className="text-xs font-semibold text-muted-foreground">Timeline / Deadline</p>
            <p className="mt-1 font-medium text-foreground">{brief.content.deadline || 'To be confirmed'}</p>
          </div>
        </div>

        <section className="space-y-2 rounded-md border border-border bg-background p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <CheckSquare className="h-4 w-4 text-primary" />
            Deliverables
          </h2>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {brief.deliverables.length > 0
              ? brief.deliverables.map((d) => <li key={d.id}>- {d.title}</li>)
              : <li>To be confirmed</li>}
          </ul>
        </section>

        {brief.acceptance_criteria.length > 0 && (
          <section className="space-y-1.5">
            <h2 className="font-semibold text-foreground">Acceptance Criteria</h2>
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {brief.acceptance_criteria.map((ac, i) => <li key={i}>{ac}</li>)}
            </ul>
          </section>
        )}

        {!brief.is_locked && (
          <div className="space-y-4 border-t border-border pt-5">
            <h2 className="font-semibold text-foreground">Submit Your Review Decision</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Your full name *" value={approverName} onChange={(e) => setApproverName(e.target.value)} />
              <Input type="email" placeholder="Your email *" value={approverEmail} onChange={(e) => setApproverEmail(e.target.value)} />
            </div>
            <Textarea placeholder="Comments or requested revisions (optional)..." value={comments} onChange={(e) => setComments(e.target.value)} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" disabled={submitting} onClick={() => submitDecision('changes_requested')}>
                Request Changes
              </Button>
              <Button type="button" disabled={submitting} onClick={() => submitDecision('approved')}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                Approve &amp; Lock Scope
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
