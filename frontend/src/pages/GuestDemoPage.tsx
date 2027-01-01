import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  ClipboardList,
  Copy,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/StatusBadge'
import { QuestionnaireRenderer } from '@/components/questionnaire/QuestionnaireRenderer'
import { ILLUSTRATIVE_CLIENT_MESSAGE } from '@/lib/illustrative-data'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  runGuestDemoAnalysis,
  runGuestDemoQuestionnaire,
  type GuestQuestionnaireSchema,
} from '@/services/guestDemo'
import type { AnalysisFinding, AnalysisResponse, EvidenceTraceItem } from '@/types/analysis'

const STORAGE_KEY = 'briefready_guest_demo_v1'

interface GuestSessionState {
  message: string
  analysis: AnalysisResponse | null
  questionnaire: GuestQuestionnaireSchema | null
  briefScope: string
  briefBudget: string
  briefDeadline: string
  briefDesign: string
  briefUnresolved: string
}

function loadGuestSession(): GuestSessionState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as GuestSessionState
  } catch {
    // Ignore storage errors
  }
  return {
    message: '',
    analysis: null,
    questionnaire: null,
    briefScope: '',
    briefBudget: 'To be confirmed',
    briefDeadline: 'To be confirmed',
    briefDesign: '',
    briefUnresolved: '',
  }
}

export function GuestDemoPage() {
  useDocumentTitle('Live Guest Demo')
  const [state, setState] = useState<GuestSessionState>(loadGuestSession)
  const [tab, setTab] = useState<'analysis' | 'questionnaire' | 'brief'>('analysis')
  const [analysing, setAnalysing] = useState(false)
  const [generatingQ, setGeneratingQ] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<{ start: number; end: number; status: 'confirmed' | 'unclear' | 'missing' } | null>(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore quota errors
    }
  }, [state])

  const updateField = <K extends keyof GuestSessionState>(key: K, value: GuestSessionState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }))
  }

  const handleResetDemo = () => {
    sessionStorage.removeItem(STORAGE_KEY)
    setHighlight(null)
    setError(null)
    setTab('analysis')
    setState({
      message: '',
      analysis: null,
      questionnaire: null,
      briefScope: '',
      briefBudget: 'To be confirmed',
      briefDeadline: 'To be confirmed',
      briefDesign: '',
      briefUnresolved: '',
    })
  }

  const handleAnalyse = async () => {
    if (state.message.trim().length < 15) {
      setError('Enter at least 15 characters of a client project request.')
      return
    }
    setError(null)
    setHighlight(null)
    setAnalysing(true)
    try {
      const result = await runGuestDemoAnalysis(state.message.trim())
      const confirmedLines = result.confirmed_requirements.map((f) => `- ${f.statement}`).join('\n')
      const unresolvedLines = [...result.unclear_requirements, ...result.missing_requirements]
        .map((f) => `- [${f.status}] ${f.statement} — To be confirmed`)
        .join('\n')
      setState((prev) => ({
        ...prev,
        analysis: result,
        questionnaire: null,
        briefScope: confirmedLines || 'To be confirmed — no confirmed requirements extracted yet.',
        briefUnresolved: unresolvedLines,
      }))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to run live Gemini analysis.')
    } finally {
      setAnalysing(false)
    }
  }

  const handleGenerateQuestionnaire = async () => {
    if (!state.analysis) return
    setError(null)
    setGeneratingQ(true)
    try {
      const unresolved = [...state.analysis.unclear_requirements, ...state.analysis.missing_requirements].map(
        (f) => `[${f.category}] ${f.statement}`,
      )
      const qn = await runGuestDemoQuestionnaire({
        project_title: state.analysis.project_category,
        project_category: state.analysis.project_category,
        unresolved_requirements: unresolved,
      })
      updateField('questionnaire', qn)
      setTab('questionnaire')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate questionnaire.')
    } finally {
      setGeneratingQ(false)
    }
  }

  const copyBrief = async () => {
    const md = [
      `# ${state.analysis?.project_category || 'Project Brief'} (Guest Demo Draft)`,
      '',
      '## Confirmed Scope',
      state.briefScope || 'To be confirmed',
      '',
      '## Budget & Deadline',
      `- Budget: ${state.briefBudget || 'To be confirmed'}`,
      `- Deadline: ${state.briefDeadline || 'To be confirmed'}`,
      '',
      '## Design Preferences',
      state.briefDesign || 'To be confirmed',
      '',
      '## Unresolved Decisions',
      state.briefUnresolved || '- None',
    ].join('\n')
    await navigator.clipboard.writeText(md)
    setCopiedKey('brief')
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const renderSourceWithHighlight = (text: string) => {
    if (!highlight || highlight.start < 0 || highlight.end <= highlight.start) return text
    const cls =
      highlight.status === 'confirmed'
        ? 'bg-confirmed-bg text-confirmed-foreground ring-confirmed-border'
        : 'bg-unclear-bg text-unclear-foreground ring-unclear-border'
    return (
      <>
        {text.slice(0, highlight.start)}
        <mark className={`rounded-sm px-1 py-0.5 ring-1 ring-inset ${cls}`}>
          {text.slice(highlight.start, highlight.end)}
        </mark>
        {text.slice(highlight.end)}
      </>
    )
  }

  const renderFindings = (items: AnalysisFinding[]) =>
    items.length === 0 ? (
      <p className="text-xs text-muted-foreground">None identified.</p>
    ) : (
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li key={item.id} className="rounded-md border border-border bg-background p-3 text-xs">
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={item.status} />
              <span className="font-medium text-muted-foreground">{item.category}</span>
              {item.downgraded_from && (
                <Badge variant="unclear">ScopeGuard downgrade</Badge>
              )}
            </div>
            <p className="font-medium text-foreground">{item.statement}</p>
            {item.evidence.map((ev: EvidenceTraceItem, i: number) =>
              ev.verified && ev.start_char !== null && ev.end_char !== null ? (
                <button
                  key={i}
                  type="button"
                  onClick={() =>
                    setHighlight({ start: ev.start_char!, end: ev.end_char!, status: item.status })
                  }
                  className="mt-1.5 mr-1.5 inline-block rounded-sm border border-border bg-surface px-2 py-0.5 text-left text-[11px] hover:border-primary/50"
                >
                  &ldquo;{ev.quote}&rdquo; (highlight)
                </button>
              ) : null,
            )}
          </li>
        ))}
      </ul>
    )

  return (
    <div className="container py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              BriefReady Live Demo
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Try real Gemini requirement analysis, EvidenceTrace, adaptive questionnaires, and
              editable briefs with no registration required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={handleResetDemo}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset demo
            </Button>
            <Link to="/signup" className={buttonVariants({ variant: 'default', size: 'sm' })}>
              Create free account
            </Link>
          </div>
        </div>

        {/* Isolation banner */}
        <div className="flex items-start gap-2.5 rounded-md border border-primary/20 bg-primary-soft/60 px-4 py-3 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            <strong>Guest session (isolated):</strong> Data is stored temporarily in this browser
            tab&apos;s session storage and never touches registered user accounts. Sign up to save
            projects permanently, share public profile links, and send email notifications.
          </p>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Input card */}
        <Card className="shadow-subtle">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Client Project Request</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => updateField('message', ILLUSTRATIVE_CLIENT_MESSAGE)}
              >
                Load example request
              </Button>
            </div>
            <CardDescription className="text-xs">
              Paste any vague or incomplete request — powered by live Google Gemini (rate-limited for guest sessions).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              className="min-h-[120px]"
              placeholder="Paste a client request from WhatsApp, email, or a brief note..."
              value={state.message}
              onChange={(e) => updateField('message', e.target.value)}
            />
            <div className="flex justify-end">
              <Button type="button" disabled={analysing} onClick={handleAnalyse}>
                {analysing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analysing with Gemini…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analyse Request
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {state.analysis && (
          <div className="space-y-5">
            {/* Step tabs */}
            <div className="flex flex-wrap gap-2 border-b border-border pb-3">
              <Button type="button" size="sm" variant={tab === 'analysis' ? 'default' : 'secondary'} onClick={() => setTab('analysis')}>
                <Sparkles className="h-3.5 w-3.5" />
                1. AI Analysis
              </Button>
              <Button type="button" size="sm" variant={tab === 'questionnaire' ? 'default' : 'secondary'} onClick={() => (state.questionnaire ? setTab('questionnaire') : handleGenerateQuestionnaire())} disabled={generatingQ}>
                {generatingQ ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ClipboardList className="h-3.5 w-3.5" />}
                2. Adaptive Questionnaire
              </Button>
              <Button type="button" size="sm" variant={tab === 'brief' ? 'default' : 'secondary'} onClick={() => setTab('brief')}>
                <FileText className="h-3.5 w-3.5" />
                3. Editable Brief
              </Button>
            </div>

            {tab === 'analysis' && (
              <div className="space-y-5">
                <Card className="shadow-subtle">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-sm">Original Message (Click any verified quote to highlight)</CardTitle>
                      <Badge variant="primary">Readiness: {state.analysis.readiness.score}/100</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="whitespace-pre-wrap rounded-md border border-border bg-background p-3.5 text-xs leading-relaxed">
                      {renderSourceWithHighlight(state.analysis.original_message)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{state.analysis.readiness.disclaimer}</p>
                  </CardContent>
                </Card>

                <div className="grid gap-4 lg:grid-cols-3">
                  <Card className="shadow-subtle">
                    <CardHeader><CardTitle className="text-sm">Confirmed ({state.analysis.confirmed_requirements.length})</CardTitle></CardHeader>
                    <CardContent>{renderFindings(state.analysis.confirmed_requirements)}</CardContent>
                  </Card>
                  <Card className="shadow-subtle">
                    <CardHeader><CardTitle className="text-sm">Unclear ({state.analysis.unclear_requirements.length})</CardTitle></CardHeader>
                    <CardContent>{renderFindings(state.analysis.unclear_requirements)}</CardContent>
                  </Card>
                  <Card className="shadow-subtle">
                    <CardHeader><CardTitle className="text-sm">Missing ({state.analysis.missing_requirements.length})</CardTitle></CardHeader>
                    <CardContent>{renderFindings(state.analysis.missing_requirements)}</CardContent>
                  </Card>
                </div>
              </div>
            )}

            {tab === 'questionnaire' && state.questionnaire && (
              <Card className="shadow-subtle">
                <CardHeader>
                  <CardTitle className="text-base">{state.questionnaire.title}</CardTitle>
                  <CardDescription>{state.questionnaire.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <QuestionnaireRenderer questions={state.questionnaire.questions} previewMode />
                </CardContent>
              </Card>
            )}

            {tab === 'brief' && (
              <Card className="shadow-subtle">
                <CardHeader className="flex flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">Editable Guest Draft Brief</CardTitle>
                    <CardDescription className="text-xs">Stored in this tab only — create an account to save permanently &amp; lock scope.</CardDescription>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={copyBrief}>
                    {copiedKey === 'brief' ? <Check className="h-3.5 w-3.5 text-confirmed" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === 'brief' ? 'Copied!' : 'Copy brief'}
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Confirmed Scope</label>
                    <Textarea value={state.briefScope} onChange={(e) => updateField('briefScope', e.target.value)} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Budget</label>
                      <Input value={state.briefBudget} onChange={(e) => updateField('briefBudget', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Deadline</label>
                      <Input value={state.briefDeadline} onChange={(e) => updateField('briefDeadline', e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Design Preferences</label>
                    <Input value={state.briefDesign} placeholder="e.g. Minimalist, clean whitespace" onChange={(e) => updateField('briefDesign', e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Unresolved Decisions (To be confirmed)</label>
                    <Textarea value={state.briefUnresolved} onChange={(e) => updateField('briefUnresolved', e.target.value)} />
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
