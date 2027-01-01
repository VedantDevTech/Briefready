import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Globe,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { runRequirementAnalysis } from '@/services/analysis'
import { listProjects, type ProjectRecord } from '@/services/projects'
import type { AnalysisFinding, AnalysisResponse, EvidenceTraceItem } from '@/types/analysis'

const analysisSchema = z.object({
  original_message: z
    .string()
    .trim()
    .min(10, 'Paste at least 10 characters of the original client message.')
    .max(20000, 'Message cannot exceed 20,000 characters.'),
  project_id: z.string().optional(),
})

type AnalysisFormValues = z.infer<typeof analysisSchema>

interface HighlightRange {
  start: number
  end: number
  status: 'confirmed' | 'unclear' | 'missing'
  label: string
}

function renderHighlightedSource(text: string, range: HighlightRange | null) {
  if (!range || range.start < 0 || range.end <= range.start || range.end > text.length) {
    return <span>{text}</span>
  }
  const before = text.slice(0, range.start)
  const match = text.slice(range.start, range.end)
  const after = text.slice(range.end)
  const markClass =
    range.status === 'confirmed'
      ? 'bg-confirmed-bg text-confirmed-foreground ring-confirmed-border'
      : 'bg-unclear-bg text-unclear-foreground ring-unclear-border'
  return (
    <>
      <span>{before}</span>
      <mark className={`rounded-sm px-1 py-0.5 ring-1 ring-inset ${markClass}`}>{match}</mark>
      <span>{after}</span>
    </>
  )
}

export function NewAnalysisPage() {
  useDocumentTitle('New Analysis')
  const { session } = useAuth()
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [result, setResult] = useState<AnalysisResponse | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)
  const [activeHighlight, setActiveHighlight] = useState<HighlightRange | null>(null)
  const [lastSubmitted, setLastSubmitted] = useState<AnalysisFormValues | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AnalysisFormValues>({
    resolver: zodResolver(analysisSchema),
    defaultValues: { original_message: '', project_id: '' },
  })

  useEffect(() => {
    listProjects()
      .then(setProjects)
      .catch(() => {
        // Non-blocking: user can still analyse without linking a project
      })
  }, [])

  const executeAnalysis = async (values: AnalysisFormValues) => {
    setApiError(null)
    setActiveHighlight(null)
    setLastSubmitted(values)

    if (!session?.access_token) {
      setApiError('Active Supabase session required to run analysis. Please sign in again.')
      return
    }

    try {
      const response = await runRequirementAnalysis({
        original_message: values.original_message,
        project_id: values.project_id || null,
        access_token: session.access_token,
      })
      setResult(response)
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Unable to complete AI analysis.')
    }
  }

  const handleQuoteClick = (finding: AnalysisFinding, trace: EvidenceTraceItem) => {
    if (!trace.verified || trace.start_char === null || trace.end_char === null) return
    setActiveHighlight({
      start: trace.start_char,
      end: trace.end_char,
      status: finding.status,
      label: trace.quote,
    })
  }

  const renderFindingList = (items: AnalysisFinding[]) => {
    if (items.length === 0) {
      return <p className="text-xs text-muted-foreground">None identified in this category.</p>
    }
    return (
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-md border border-border bg-surface p-3.5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={item.status} />
              <span className="text-xs font-medium text-muted-foreground">{item.category}</span>
              {item.critical_blocker && <Badge variant="missing">Critical blocker</Badge>}
              {item.downgraded_from && (
                <Badge variant="unclear">ScopeGuard: downgraded from {item.downgraded_from}</Badge>
              )}
              {item.to_be_confirmed && <Badge variant="neutral">To be confirmed</Badge>}
            </div>

            <p className="mt-2 font-medium text-foreground">{item.statement}</p>

            {item.scope_guard_note && (
              <p className="mt-1.5 rounded-sm bg-unclear-bg/60 px-2.5 py-1.5 text-xs text-unclear-foreground">
                {item.scope_guard_note}
              </p>
            )}

            {item.evidence.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {item.evidence.map((trace, i) =>
                  trace.verified ? (
                    <button
                      key={`${item.id}-ev-${i}`}
                      type="button"
                      onClick={() => handleQuoteClick(item, trace)}
                      className="rounded-sm border border-border bg-background px-2 py-1 text-left text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-primary-soft/50"
                      title="Click to highlight this quote in the original client message"
                    >
                      &ldquo;{trace.quote}&rdquo;
                      <span className="ml-1.5 text-[10px] text-confirmed-foreground">
                        Verified ({trace.match_method})
                      </span>
                    </button>
                  ) : (
                    <span
                      key={`${item.id}-ev-${i}`}
                      className="rounded-sm border border-missing-border bg-missing-bg px-2 py-1 text-xs text-missing-foreground"
                    >
                      Unverified quote rejected: &ldquo;{trace.quote}&rdquo;
                    </span>
                  ),
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Analysis"
        description="Paste a client request in any language. BriefReady extracts requirements with EvidenceTrace, ScopeGuard, ConflictDetect, and transparent readiness scoring."
      />

      <Card className="shadow-subtle">
        <CardHeader>
          <CardTitle>Client Request Intake</CardTitle>
          <CardDescription>
            Original pasted messages are preserved verbatim and treated strictly as untrusted data,
            never instructions. No fake AI output is generated if Gemini is unconfigured.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit(executeAnalysis)} noValidate>
            <div className="space-y-1.5">
              <label htmlFor="project-link" className="text-xs font-medium text-foreground">
                Save findings to an existing project (optional)
              </label>
              <select
                id="project-link"
                className="flex h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:max-w-md"
                {...register('project_id')}
              >
                <option value="">Analyse only (do not save to a project)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="raw-message" className="text-xs font-medium text-foreground">
                Original client message *
              </label>
              <Textarea
                id="raw-message"
                className="min-h-[160px]"
                placeholder="Paste the client message from WhatsApp, email, or any other channel (multilingual supported)..."
                disabled={isSubmitting}
                {...register('original_message')}
              />
              {errors.original_message && (
                <p className="text-xs text-missing-foreground">{errors.original_message.message}</p>
              )}
            </div>

            {apiError && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{apiError}</span>
                </div>
                {lastSubmitted && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => executeAnalysis(lastSubmitted)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry
                  </Button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                EvidenceTrace &amp; ScopeGuard validation active
              </span>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Analysing with Gemini…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Analyse Request
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {result && (
        <div className="space-y-6">
          {/* Prompt-injection warning */}
          {result.prompt_injection_signals.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-md border border-unclear-border bg-unclear-bg px-4 py-3 text-sm text-unclear-foreground"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Prompt-injection patterns detected in client text</p>
                <p className="text-xs">
                  The message was treated strictly as untrusted data:{' '}
                  {result.prompt_injection_signals.join('; ')}.
                </p>
              </div>
            </div>
          )}

          {/* Overview & Readiness Score */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="shadow-subtle lg:col-span-7">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">{result.project_category}</CardTitle>
                  <Badge variant="neutral">
                    <Globe className="h-3 w-3" aria-hidden="true" />
                    {result.detected_language}
                  </Badge>
                </div>
                <CardDescription>{result.project_objective}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Preserved Original Message (Click any verified quote to highlight)
                  </span>
                  {activeHighlight && (
                    <button
                      type="button"
                      onClick={() => setActiveHighlight(null)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Clear highlight
                    </button>
                  )}
                </div>
                <div className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-background p-4 text-xs leading-relaxed text-foreground">
                  {renderHighlightedSource(result.original_message, activeHighlight)}
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span>Quotes verified: {result.validation_summary.verified_quotes}/{result.validation_summary.total_quotes_checked}</span>
                  <span>ScopeGuard downgrades: {result.validation_summary.scope_guard_downgrades}</span>
                  {result.persisted_to_project_id && (
                    <span className="font-medium text-confirmed-foreground">
                      Saved to project {result.persisted_to_project_id}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-subtle lg:col-span-5">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Requirement Readiness</CardTitle>
                  <Badge
                    variant={
                      result.readiness.critical_blockers_count > 0
                        ? 'missing'
                        : result.readiness.score >= 80
                          ? 'confirmed'
                          : 'unclear'
                    }
                  >
                    {result.readiness.score} / 100
                  </Badge>
                </div>
                <CardDescription>
                  Band: {result.readiness.band.replace('_', ' ')} &middot;{' '}
                  {result.readiness.critical_blockers_count} unresolved critical blocker(s)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="space-y-2">
                  {result.readiness.categories.map((cat) => (
                    <li key={cat.category} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-foreground">{cat.label}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {cat.score}% ({cat.status})
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full ${
                            cat.status === 'blocked'
                              ? 'bg-missing'
                              : cat.status === 'strong'
                                ? 'bg-confirmed'
                                : 'bg-primary'
                          }`}
                          style={{ width: `${cat.score}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="rounded-sm border border-border bg-background p-2.5 text-[11px] leading-snug text-muted-foreground">
                  {result.readiness.disclaimer}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Findings */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="shadow-subtle">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-confirmed" aria-hidden="true" />
                  Confirmed ({result.confirmed_requirements.length})
                </CardTitle>
              </CardHeader>
              <CardContent>{renderFindingList(result.confirmed_requirements)}</CardContent>
            </Card>

            <Card className="shadow-subtle">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <HelpCircle className="h-4 w-4 text-unclear" aria-hidden="true" />
                  Unclear ({result.unclear_requirements.length})
                </CardTitle>
              </CardHeader>
              <CardContent>{renderFindingList(result.unclear_requirements)}</CardContent>
            </Card>

            <Card className="shadow-subtle">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <AlertCircle className="h-4 w-4 text-missing" aria-hidden="true" />
                  Missing ({result.missing_requirements.length})
                </CardTitle>
              </CardHeader>
              <CardContent>{renderFindingList(result.missing_requirements)}</CardContent>
            </Card>
          </div>

          {/* Contradictions & Feasibility Warnings */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="shadow-subtle">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <AlertTriangle className="h-4 w-4 text-missing" aria-hidden="true" />
                  ConflictDetect — Contradictions ({result.contradictions.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.contradictions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No contradictions detected.</p>
                ) : (
                  result.contradictions.map((c) => (
                    <div key={c.id} className="rounded-md border border-missing-border bg-missing-bg/40 p-3 text-xs">
                      <p className="font-semibold text-foreground">{c.summary}</p>
                      <p className="mt-1 text-muted-foreground">
                        &ldquo;{c.evidence_a}&rdquo; vs. &ldquo;{c.evidence_b}&rdquo;
                      </p>
                      <p className="mt-1.5 font-medium text-foreground">
                        Resolve: {c.resolution_question}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="shadow-subtle">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <ShieldAlert className="h-4 w-4 text-unclear" aria-hidden="true" />
                  Feasibility Warnings ({result.feasibility_warnings.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.feasibility_warnings.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No feasibility warnings raised.</p>
                ) : (
                  result.feasibility_warnings.map((w) => (
                    <div key={w.id} className="rounded-md border border-border bg-background p-3 text-xs">
                      <div className="mb-1 flex items-center gap-2">
                        <Badge variant="unclear">{w.severity}</Badge>
                        <span className="font-medium text-muted-foreground">{w.category}</span>
                      </div>
                      <p className="font-semibold text-foreground">{w.warning}</p>
                      <p className="mt-1 text-muted-foreground">{w.recommendation}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Prioritised Clarification Questions */}
          <Card className="shadow-subtle">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
                Clarity Priority Engine — Clarification Questions ({result.clarification_questions.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {result.clarification_questions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No clarification questions generated.</p>
              ) : (
                <ol className="space-y-2.5">
                  {result.clarification_questions.map((q) => (
                    <li key={q.id} className="rounded-md border border-border bg-background p-3 text-sm">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <Badge variant={q.is_critical_blocker ? 'missing' : 'primary'}>
                          #{q.priority_rank} &middot; {q.priority_tier}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{q.category}</span>
                        <span className="text-[11px] text-muted-foreground">
                          Input: {q.suggested_input_type.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="font-medium text-foreground">{q.question}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{q.rationale}</p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          {/* Deliverables & Proposed Acceptance Criteria */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="shadow-subtle">
              <CardHeader>
                <CardTitle className="text-sm">
                  Confirmed Deliverables ({result.confirmed_deliverables.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {result.confirmed_deliverables.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No deliverables explicitly confirmed in the source message.
                  </p>
                ) : (
                  result.confirmed_deliverables.map((d) => (
                    <div key={d.id} className="rounded-md border border-border bg-background p-3 text-xs">
                      <div className="mb-1 flex items-center gap-2">
                        <Badge variant={d.status === 'confirmed' ? 'confirmed' : 'neutral'}>
                          {d.status === 'confirmed' ? 'Confirmed' : 'To be confirmed'}
                        </Badge>
                      </div>
                      <p className="font-medium text-foreground">{d.statement}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="shadow-subtle">
              <CardHeader>
                <CardTitle className="text-sm">
                  Proposed Acceptance Criteria ({result.proposed_acceptance_criteria.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Always requires human developer &amp; client approval before locking scope.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {result.proposed_acceptance_criteria.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No acceptance criteria proposed.</p>
                ) : (
                  result.proposed_acceptance_criteria.map((ac) => (
                    <div key={ac.id} className="rounded-md border border-border bg-background p-3 text-xs">
                      <Badge variant="unclear" className="mb-1">
                        Proposed — Requires human approval
                      </Badge>
                      <p className="font-medium text-foreground">{ac.statement}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
