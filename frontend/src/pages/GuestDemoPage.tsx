import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckSquare,
  ClipboardList,
  Copy,
  Download,
  FileText,
  Info,
  Link2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/StatusBadge'
import { QuestionnaireRenderer } from '@/components/questionnaire/QuestionnaireRenderer'
import { GUEST_DEMO_SAMPLES } from '@/lib/illustrative-data'
import { getPublicAppOrigin } from '@/lib/urls'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  createGuestShareLink,
  fetchGuestResponses,
  runGuestDemoAnalysis,
  runGuestDemoQuestionnaire,
  type GuestQuestionnaireSchema,
  type GuestShareBundle,
  type GuestSubmittedResponse,
} from '@/services/guestDemo'
import type { AnalysisFinding, AnalysisResponse, EvidenceTraceItem } from '@/types/analysis'

const STORAGE_KEY = 'briefready_guest_demo_v2'

interface DemoDeliverable {
  id: string
  title: string
  completed: boolean
}

interface GuestSessionState {
  message: string
  analysis: AnalysisResponse | null
  questionnaire: GuestQuestionnaireSchema | null
  share: GuestShareBundle | null
  clientResponses: GuestSubmittedResponse[]
  briefScope: string
  briefBudget: string
  briefDeadline: string
  briefDesign: string
  briefUnresolved: string
  deliverables: DemoDeliverable[]
}

const EMPTY_STATE: GuestSessionState = {
  message: '',
  analysis: null,
  questionnaire: null,
  share: null,
  clientResponses: [],
  briefScope: '',
  briefBudget: 'To be confirmed',
  briefDeadline: 'To be confirmed',
  briefDesign: '',
  briefUnresolved: '',
  deliverables: [],
}

function loadGuestSession(): GuestSessionState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) return { ...EMPTY_STATE, ...(JSON.parse(raw) as Partial<GuestSessionState>) }
  } catch {
    // Ignore storage errors
  }
  return EMPTY_STATE
}

function formatAnswer(val: unknown): string {
  if (val === undefined || val === null || val === '') return ''
  if (Array.isArray(val)) return val.join(', ')
  if (typeof val === 'object') {
    const vp = val as { selected_styles?: string[]; custom_suggestion?: string; reference_urls?: string[] }
    const parts: string[] = []
    if (vp.selected_styles?.length) parts.push(`Styles: ${vp.selected_styles.join(', ')}`)
    if (vp.custom_suggestion?.trim()) parts.push(`Notes: ${vp.custom_suggestion.trim()}`)
    if (vp.reference_urls?.length) parts.push(`Refs: ${vp.reference_urls.join(', ')}`)
    return parts.join(' | ')
  }
  return String(val).trim()
}

export function GuestDemoPage() {
  useDocumentTitle('Live Guest Demo')
  const [state, setState] = useState<GuestSessionState>(loadGuestSession)
  const [tab, setTab] = useState<'analysis' | 'questionnaire' | 'brief'>('analysis')
  const [analysing, setAnalysing] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [newDeliv, setNewDeliv] = useState('')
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
    setNotice(null)
    setTab('analysis')
    setState(EMPTY_STATE)
  }

  const handleAnalyse = async () => {
    if (state.message.trim().length < 15) {
      setError('Enter at least 15 characters of a client project request.')
      return
    }
    setError(null)
    setNotice(null)
    setHighlight(null)
    setAnalysing(true)
    try {
      const result = await runGuestDemoAnalysis(state.message.trim())
      const confirmedLines = result.confirmed_requirements.map((f) => `- ${f.statement}`).join('\n')
      const unresolvedLines = [...result.unclear_requirements, ...result.missing_requirements]
        .map((f) => `- [${f.status}] ${f.statement} — To be confirmed`)
        .join('\n')
      const initialDeliverables: DemoDeliverable[] = result.confirmed_deliverables.map((d, i) => ({
        id: d.id || `d-${i}`,
        title: d.statement,
        completed: false,
      }))

      // Auto-generate personalized adaptive questionnaire right after analysis
      let autoQn: GuestQuestionnaireSchema | null = null
      try {
        const unresolved = [...result.unclear_requirements, ...result.missing_requirements].map(
          (f) => `[${f.category}] ${f.statement}`,
        )
        autoQn = await runGuestDemoQuestionnaire({
          project_title: result.project_category,
          project_category: result.project_category,
          unresolved_requirements: unresolved,
        })
      } catch {
        // Non-blocking: user can still view analysis and generate questionnaire manually
      }

      setState((prev) => ({
        ...prev,
        analysis: result,
        questionnaire: autoQn,
        share: null,
        clientResponses: [],
        briefScope: confirmedLines || 'To be confirmed — no confirmed requirements extracted yet.',
        briefUnresolved: unresolvedLines,
        deliverables: initialDeliverables,
      }))
      setTab('analysis')
      if (autoQn) {
        setNotice(`Analysis complete & personalised ${autoQn.questions.length}-question adaptive questionnaire generated automatically.`)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to run live Gemini analysis.')
    } finally {
      setAnalysing(false)
    }
  }

  const handleCreateShareLink = async () => {
    if (!state.questionnaire) return
    setError(null)
    setNotice(null)
    setSharing(true)
    try {
      const bundle = await createGuestShareLink(state.questionnaire)
      updateField('share', bundle)
      setNotice('Shareable guest questionnaire link created (auto-expires in 2 hours). Open it in a separate tab or incognito window to test the client flow.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create shareable link.')
    } finally {
      setSharing(false)
    }
  }

  const handleSyncResponses = async () => {
    if (!state.share || !state.questionnaire) return
    setError(null)
    setNotice(null)
    setSyncing(true)
    try {
      const responses = await fetchGuestResponses(state.share.share_token, state.share.owner_secret)
      if (responses.length === 0) {
        setNotice('No client submissions yet for this link.')
        return
      }
      const qMap = new Map(state.questionnaire.questions.map((q) => [q.id, q]))
      let nextBudget = state.briefBudget
      let nextDeadline = state.briefDeadline
      const designNotes: string[] = state.briefDesign ? [state.briefDesign] : []
      const unresolvedAdd: string[] = []
      const scopeAdd: string[] = []

      for (const resp of responses) {
        const ans = resp.answers?.responses ?? {}
        const unanswered = new Set(resp.answers?.unanswered_question_ids ?? [])
        for (const [qid, raw] of Object.entries(ans)) {
          if (unanswered.has(qid)) continue
          const formatted = formatAnswer(raw)
          if (!formatted) continue
          const q = qMap.get(qid)
          const label = q?.label ?? qid
          const lower = label.toLowerCase()
          if (q?.input_type === 'budget' || lower.includes('budget')) {
            nextBudget = `${formatted} (client_answer from ${resp.respondent_name})`
          } else if (q?.input_type === 'date' || lower.includes('deadline') || lower.includes('launch')) {
            nextDeadline = `${formatted} (client_answer from ${resp.respondent_name})`
          } else if (q?.input_type === 'visual_preference' || lower.includes('design')) {
            designNotes.push(formatted)
          } else {
            scopeAdd.push(`- [client_answer] ${label}: ${formatted}`)
          }
        }
        for (const uid of unanswered) {
          const q = qMap.get(uid)
          unresolvedAdd.push(`- [unanswered] ${q?.label ?? uid} — To be confirmed`)
        }
      }

      setState((prev) => ({
        ...prev,
        clientResponses: responses,
        briefBudget: nextBudget,
        briefDeadline: nextDeadline,
        briefDesign: designNotes.join(' | '),
        briefScope: scopeAdd.length ? `${prev.briefScope}\n${scopeAdd.join('\n')}` : prev.briefScope,
        briefUnresolved: unresolvedAdd.length ? `${prev.briefUnresolved}\n${unresolvedAdd.join('\n')}` : prev.briefUnresolved,
      }))
      setTab('brief')
      setNotice(`Synchronised ${responses.length} client response(s) into the editable brief. Unanswered items remain marked To be confirmed.`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sync guest responses.')
    } finally {
      setSyncing(false)
    }
  }

  const buildMarkdown = () =>
    [
      `# ${state.analysis?.project_category || 'Project Brief'} (Guest Demo Draft)`,
      '',
      '## Confirmed Scope',
      state.briefScope || 'To be confirmed',
      '',
      '## Deliverables Checklist',
      ...(state.deliverables.length
        ? state.deliverables.map((d) => `- [${d.completed ? 'x' : ' '}] ${d.title}`)
        : ['- To be confirmed']),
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

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const exportMarkdown = () => {
    const blob = new Blob([buildMarkdown()], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'briefready-guest-demo-brief.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  const shareUrl = state.share ? `${getPublicAppOrigin()}/demo/q/${state.share.share_token}` : ''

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
              {item.downgraded_from && <Badge variant="unclear">ScopeGuard downgrade</Badge>}
            </div>
            <p className="font-medium text-foreground">{item.statement}</p>
            {item.evidence.map((ev: EvidenceTraceItem, i: number) =>
              ev.verified && ev.start_char !== null && ev.end_char !== null ? (
                <button
                  key={i}
                  type="button"
                  onClick={() => setHighlight({ start: ev.start_char!, end: ev.end_char!, status: item.status })}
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
              Real Gemini requirement analysis, shareable adaptive questionnaires, response sync,
              and editable briefs — no registration required.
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

        <div className="flex items-start gap-2.5 rounded-md border border-primary/20 bg-primary-soft/60 px-4 py-3 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            <strong>Guest session (isolated &amp; temporary):</strong> Demo questionnaire links
            auto-expire in 2 hours and only this browser tab can read submitted responses. Create a
            free account for permanent project storage, public developer profiles, and email
            notifications.
          </p>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div role="status" className="flex items-start gap-2 rounded-md border border-confirmed-border bg-confirmed-bg px-4 py-3 text-sm text-confirmed-foreground">
            <Check className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Input & 4 clickable sample requests */}
        <Card className="shadow-subtle">
          <CardHeader className="space-y-3 pb-3">
            <div>
              <CardTitle className="text-base">Choose a Sample Request or Paste Your Own</CardTitle>
              <CardDescription className="text-xs">
                Powered by live Google Gemini API (rate-limited for guest sessions). Edit any sample freely before analysing.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {GUEST_DEMO_SAMPLES.map((sample) => (
                <Button
                  key={sample.id}
                  type="button"
                  variant={state.message === sample.message ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => updateField('message', sample.message)}
                >
                  {sample.label}
                </Button>
              ))}
            </div>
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
                    Analysing &amp; generating questionnaire…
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
            <div className="flex flex-wrap gap-2 border-b border-border pb-3">
              <Button type="button" size="sm" variant={tab === 'analysis' ? 'default' : 'secondary'} onClick={() => setTab('analysis')}>
                <Sparkles className="h-3.5 w-3.5" />
                1. AI Analysis
              </Button>
              <Button type="button" size="sm" variant={tab === 'questionnaire' ? 'default' : 'secondary'} onClick={() => setTab('questionnaire')}>
                <ClipboardList className="h-3.5 w-3.5" />
                2. Adaptive Questionnaire
              </Button>
              <Button type="button" size="sm" variant={tab === 'brief' ? 'default' : 'secondary'} onClick={() => setTab('brief')}>
                <FileText className="h-3.5 w-3.5" />
                3. Editable Brief ({state.clientResponses.length} response{state.clientResponses.length === 1 ? '' : 's'})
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

                {state.analysis.contradictions.length > 0 && (
                  <Card className="shadow-subtle">
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <AlertTriangle className="h-4 w-4 text-missing" />
                        ConflictDetect — Contradictions ({state.analysis.contradictions.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {state.analysis.contradictions.map((c) => (
                        <div key={c.id} className="rounded-md border border-missing-border bg-missing-bg/40 p-3 text-xs">
                          <p className="font-semibold text-foreground">{c.summary}</p>
                          <p className="mt-1 text-muted-foreground">Resolve: {c.resolution_question}</p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {state.analysis.clarification_questions.length > 0 && (
                  <Card className="shadow-subtle">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Prioritized Clarification Questions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ol className="space-y-2 text-xs">
                        {state.analysis.clarification_questions.map((q) => (
                          <li key={q.id} className="rounded-sm border border-border bg-background p-2.5">
                            <Badge variant={q.is_critical_blocker ? 'missing' : 'primary'} className="mr-2">
                              #{q.priority_rank} &middot; {q.priority_tier}
                            </Badge>
                            <span className="font-medium text-foreground">{q.question}</span>
                          </li>
                        ))}
                      </ol>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {tab === 'questionnaire' && (
              <Card className="shadow-subtle">
                <CardHeader className="space-y-3 border-b border-border pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{state.questionnaire?.title || 'Adaptive Questionnaire'}</CardTitle>
                      <CardDescription className="text-xs">
                        {state.questionnaire?.description || 'Share this questionnaire with a second browser session to test client response sync.'}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {state.questionnaire && (
                        <Button type="button" size="sm" disabled={sharing} onClick={handleCreateShareLink}>
                          {sharing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                          Generate shareable link
                        </Button>
                      )}
                      {state.share && (
                        <Button type="button" variant="secondary" size="sm" disabled={syncing} onClick={handleSyncResponses}>
                          {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                          Sync client responses
                        </Button>
                      )}
                    </div>
                  </div>
                  {shareUrl && (
                    <div className="flex flex-wrap items-center gap-2 rounded-sm border border-primary/20 bg-primary-soft/50 p-2 text-xs">
                      <code className="flex-1 truncate px-2 text-foreground">{shareUrl}</code>
                      <Button type="button" size="sm" variant="secondary" onClick={() => copyText(shareUrl, 'share')}>
                        {copiedKey === 'share' ? 'Copied!' : 'Copy link'}
                      </Button>
                      <a href={shareUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                        Open link
                      </a>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="pt-5">
                  {state.questionnaire ? (
                    <QuestionnaireRenderer questions={state.questionnaire.questions} previewMode />
                  ) : (
                    <p className="text-xs text-muted-foreground">Click &ldquo;Analyse Request&rdquo; again to generate the adaptive questionnaire.</p>
                  )}
                </CardContent>
              </Card>
            )}

            {tab === 'brief' && (
              <Card className="shadow-subtle">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base">Editable Guest Draft Brief</CardTitle>
                    <CardDescription className="text-xs">
                      Temporary tab storage — create a free account to save permanently, lock approved scope, and email clients.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => copyText(buildMarkdown(), 'brief')}>
                      {copiedKey === 'brief' ? <Check className="h-3.5 w-3.5 text-confirmed" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey === 'brief' ? 'Copied!' : 'Copy brief'}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={exportMarkdown}>
                      <Download className="h-3.5 w-3.5" />
                      Export .md
                    </Button>
                  </div>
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

                  {/* Interactive deliverables checklist */}
                  <div className="space-y-2 rounded-md border border-border bg-background p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                      <CheckSquare className="h-4 w-4 text-primary" />
                      Interactive Deliverables Checklist
                    </p>
                    {state.deliverables.map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2 text-sm">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={d.completed}
                            onChange={(e) =>
                              updateField(
                                'deliverables',
                                state.deliverables.map((item) =>
                                  item.id === d.id ? { ...item, completed: e.target.checked } : item,
                                ),
                              )
                            }
                          />
                          <span className={d.completed ? 'line-through text-muted-foreground' : 'text-foreground'}>
                            {d.title}
                          </span>
                        </label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => updateField('deliverables', state.deliverables.filter((i) => i.id !== d.id))}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-2">
                      <Input
                        placeholder="Add deliverable..."
                        value={newDeliv}
                        onChange={(e) => setNewDeliv(e.target.value)}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (!newDeliv.trim()) return
                          updateField('deliverables', [
                            ...state.deliverables,
                            { id: `d-${Date.now()}`, title: newDeliv.trim(), completed: false },
                          ])
                          setNewDeliv('')
                        }}
                      >
                        Add
                      </Button>
                    </div>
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
