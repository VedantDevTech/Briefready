import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Check,
  ClipboardList,
  Copy,
  Download,
  Eye,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Link2,
  Loader2,
  Lock,
  MessageSquareText,
  Pencil,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { WorkspaceShell, type WorkspaceNavEntry } from '@/layouts/DashboardLayout'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/StatusBadge'
import { StructuredBriefView } from '@/components/brief/StructuredBriefView'
import { QuestionnaireRenderer } from '@/components/questionnaire/QuestionnaireRenderer'
import { QuestionnaireEditor, validateQuestionnaireQuestions } from '@/components/questionnaire/QuestionnaireEditor'
import { GUEST_DEMO_SAMPLES } from '@/lib/illustrative-data'
import { getPublicAppOrigin } from '@/lib/urls'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  createGuestShareLink,
  fetchGuestResponses,
  runGuestDemoAnalysis,
  runGuestDemoQuestionnaire,
  syncGuestBrief,
  type GuestQuestionnaireSchema,
  type GuestShareBundle,
  type GuestSubmittedResponse,
} from '@/services/guestDemo'
import type { AnalysisFinding, AnalysisResponse, EvidenceTraceItem } from '@/types/analysis'

const STORAGE_KEY = 'briefready_guest_demo_v3'

type GuestSection =
  | 'overview'
  | 'analysis'
  | 'questionnaires'
  | 'responses'
  | 'brief'
  | 'notifications'
  | 'projects'
  | 'profile'
  | 'settings'

interface DemoDeliverable {
  id: string
  title: string
  completed: boolean
  provenance?: string
}

interface DemoNotification {
  id: string
  title: string
  message: string
  createdAt: string
  read: boolean
}

interface GuestSessionState {
  message: string
  analysis: AnalysisResponse | null
  questionnaire: GuestQuestionnaireSchema | null
  share: GuestShareBundle | null
  clientResponses: GuestSubmittedResponse[]
  briefScope: string
  briefFeatures: string[]
  briefBudget: string
  briefDeadline: string
  briefDesign: string
  briefResponsibilities: string
  briefUnresolved: string
  deliverables: DemoDeliverable[]
  notifications: DemoNotification[]
  lastSyncedAt: string | null
}

const EMPTY_STATE: GuestSessionState = {
  message: '',
  analysis: null,
  questionnaire: null,
  share: null,
  clientResponses: [],
  briefScope: '',
  briefFeatures: [],
  briefBudget: 'To be confirmed',
  briefDeadline: 'To be confirmed',
  briefDesign: '',
  briefResponsibilities: '',
  briefUnresolved: '',
  deliverables: [],
  notifications: [],
  lastSyncedAt: null,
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

function flattenFindings(analysis: AnalysisResponse | null): Array<Record<string, unknown>> {
  if (!analysis) return []
  const reqFindings = [
    ...analysis.confirmed_requirements,
    ...analysis.unclear_requirements,
    ...analysis.missing_requirements,
  ].map((f) => ({
    status: f.status,
    category: f.category,
    statement: f.statement,
    provenance: f.provenance,
  }))
  const delivFindings = analysis.confirmed_deliverables.map((d) => ({
    status: d.status,
    category: 'Deliverable',
    statement: d.statement,
    provenance: d.provenance,
  }))
  return [...reqFindings, ...delivFindings]
}

export function GuestDemoPage() {
  useDocumentTitle('Live Guest Demo — Developer Workspace')
  const [state, setState] = useState<GuestSessionState>(loadGuestSession)
  const [section, setSection] = useState<GuestSection>(() =>
    loadGuestSession().analysis ? 'overview' : 'analysis',
  )
  const [analysing, setAnalysing] = useState(false)
  const [generatingQn, setGeneratingQn] = useState(false)
  const [qnMode, setQnMode] = useState<'preview' | 'edit'>('preview')
  const [sharing, setSharing] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<{
    start: number
    end: number
    status: 'confirmed' | 'unclear' | 'missing'
  } | null>(null)

  const seenCountRef = useRef<number>(state.clientResponses.length)
  useEffect(() => {
    seenCountRef.current = state.clientResponses.length
  }, [state.clientResponses.length])

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore quota errors
    }
  }, [state])

  const pushNotification = useCallback((title: string, message: string) => {
    const item: DemoNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      message,
      createdAt: new Date().toISOString(),
      read: false,
    }
    setState((prev) => ({
      ...prev,
      notifications: [item, ...prev.notifications].slice(0, 30),
    }))
  }, [])

  const updateField = <K extends keyof GuestSessionState>(key: K, value: GuestSessionState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }))
  }

  const applySyncedBrief = useCallback(
    (payload: Awaited<ReturnType<typeof syncGuestBrief>>) => {
      const b = payload.brief
      setState((prev) => ({
        ...prev,
        clientResponses: payload.responses,
        briefScope: b.content.confirmed_scope,
        briefFeatures: b.content.features ?? [],
        briefBudget: b.content.budget || 'To be confirmed',
        briefDeadline: b.content.deadline || 'To be confirmed',
        briefDesign: b.content.design_preferences || '',
        briefResponsibilities: b.content.responsibilities || '',
        briefUnresolved: (b.content.unresolved_decisions ?? []).join('\n'),
        deliverables:
          b.deliverables.length > 0
            ? b.deliverables.map((d) => ({
                id: d.id,
                title: d.title,
                completed: Boolean(d.completed),
                provenance: d.provenance,
              }))
            : prev.deliverables,
        lastSyncedAt: new Date().toISOString(),
      }))
    },
    [],
  )

  const handleSyncResponses = useCallback(
    async (opts?: { silent?: boolean; openBrief?: boolean }) => {
      if (!state.share) return
      if (!opts?.silent) {
        setError(null)
        setNotice(null)
      }
      setSyncing(true)
      try {
        const synced = await syncGuestBrief(state.share.share_token, state.share.owner_secret, {
          project_title: state.analysis?.project_category || state.questionnaire?.title || 'Guest Demo Project',
          findings: flattenFindings(state.analysis),
        })
        const prevCount = seenCountRef.current
        applySyncedBrief(synced)
        if (synced.response_count > prevCount) {
          const newest = synced.responses[synced.responses.length - 1]
          pushNotification(
            'New client response received',
            `${newest?.respondent_name || 'Guest Client'} submitted the questionnaire. Draft brief was automatically updated using server-side reconciliation.`,
          )
          setNotice(
            `New response from ${newest?.respondent_name || 'Guest Client'} synchronised into your draft brief.`,
          )
        } else if (!opts?.silent) {
          setNotice(
            synced.response_count === 0
              ? 'No client submissions yet for this link.'
              : `Brief re-synchronised with ${synced.response_count} client response(s). No duplicates added; unresolved items remain To be confirmed.`,
          )
        }
        if (opts?.openBrief) setSection('brief')
      } catch (err: unknown) {
        if (!opts?.silent) {
          setError(err instanceof Error ? err.message : 'Unable to synchronise guest responses.')
        }
      } finally {
        setSyncing(false)
      }
    },
    [state.share, state.analysis, state.questionnaire, applySyncedBrief, pushNotification],
  )

  // Auto-poll for submitted client responses while a share link is active
  useEffect(() => {
    if (!state.share) return
    const shareToken = state.share.share_token
    const ownerSecret = state.share.owner_secret

    const check = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const responses = await fetchGuestResponses(shareToken, ownerSecret)
        if (responses.length > seenCountRef.current) {
          await handleSyncResponses({ silent: true })
        }
      } catch {
        // Silent background poll; explicit actions surface errors
      }
    }

    const timer = window.setInterval(() => {
      void check()
    }, 8000)
    return () => window.clearInterval(timer)
  }, [state.share, handleSyncResponses])

  const handleResetDemo = () => {
    sessionStorage.removeItem(STORAGE_KEY)
    setHighlight(null)
    setError(null)
    setNotice(null)
    setSection('analysis')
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
      const confirmedLines = result.confirmed_requirements.map((f) => `[${f.provenance}] ${f.statement}`).join('\n')
      const unresolvedLines = [...result.unclear_requirements, ...result.missing_requirements]
        .map((f) => `[${f.status} / ${f.category}] ${f.statement} — To be confirmed`)
        .join('\n')
      const initialDeliverables: DemoDeliverable[] = result.confirmed_deliverables.map((d, i) => ({
        id: d.id || `d-${i}`,
        title: d.statement,
        completed: false,
        provenance: d.provenance,
      }))

      let autoQn: GuestQuestionnaireSchema | null = null
      try {
        const unresolved = [...result.unclear_requirements, ...result.missing_requirements].map(
          (f) => `[${f.category}] ${f.statement}`,
        )
        autoQn = await runGuestDemoQuestionnaire({
          project_title: result.project_objective || result.project_category,
          project_category: result.project_category,
          original_message: state.message.trim(),
          confirmed_requirements: result.confirmed_requirements.map((f) => `[${f.category}] ${f.statement}`),
          unresolved_requirements: unresolved,
          contradictions: result.contradictions.map((c) => c.summary),
        })
      } catch {
        // Non-blocking: user can generate manually from Questionnaires tab
      }

      setState((prev) => ({
        ...prev,
        analysis: result,
        questionnaire: autoQn,
        share: null,
        clientResponses: [],
        briefScope: confirmedLines || 'To be confirmed — no confirmed requirements extracted yet.',
        briefFeatures: result.confirmed_requirements.map((f) => f.statement),
        briefBudget: 'To be confirmed',
        briefDeadline: 'To be confirmed',
        briefDesign: '',
        briefResponsibilities: '',
        briefUnresolved: unresolvedLines,
        deliverables: initialDeliverables,
        lastSyncedAt: null,
      }))
      pushNotification(
        'Analysis completed',
        autoQn
          ? `Extracted ${result.confirmed_requirements.length} confirmed finding(s) and generated a ${autoQn.questions.length}-question adaptive questionnaire.`
          : `Extracted ${result.confirmed_requirements.length} confirmed finding(s). Readiness: ${result.readiness.score}/100.`,
      )
      setNotice(
        autoQn
          ? `Analysis complete & personalised ${autoQn.questions.length}-question adaptive questionnaire generated automatically.`
          : 'Analysis complete. Open Questionnaires to generate your client clarification form.',
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to run live Gemini analysis.')
    } finally {
      setAnalysing(false)
    }
  }

  const handleGenerateQuestionnaire = async () => {
    if (!state.analysis) return
    setError(null)
    setNotice(null)
    setGeneratingQn(true)
    try {
      const unresolved = [...state.analysis.unclear_requirements, ...state.analysis.missing_requirements].map(
        (f) => `[${f.category}] ${f.statement}`,
      )
      const qn = await runGuestDemoQuestionnaire({
        project_title: state.analysis.project_objective || state.analysis.project_category,
        project_category: state.analysis.project_category,
        original_message: state.message.trim(),
        confirmed_requirements: state.analysis.confirmed_requirements.map((f) => `[${f.category}] ${f.statement}`),
        unresolved_requirements: unresolved,
        contradictions: state.analysis.contradictions.map((c) => c.summary),
      })
      updateField('questionnaire', qn)
      setNotice(`Generated ${qn.questions.length}-question adaptive questionnaire.`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate questionnaire.')
    } finally {
      setGeneratingQn(false)
    }
  }

  const handleCreateShareLink = async () => {
    if (!state.questionnaire) return
    const validationErr = validateQuestionnaireQuestions(state.questionnaire.questions)
    if (validationErr) {
      setError(validationErr)
      setQnMode('edit')
      return
    }
    setError(null)
    setNotice(null)
    setSharing(true)
    try {
      const bundle = await createGuestShareLink(state.questionnaire)
      updateField('share', bundle)
      pushNotification(
        'Shareable link created',
        bundle.storage_mode === 'supabase'
          ? 'Persisted securely in Supabase (auto-expires in 24 hours). Survives restarts and works on any device.'
          : 'Temporary demo link created (auto-expires in 24 hours).',
      )
      setNotice(
        bundle.storage_mode === 'supabase'
          ? 'Shareable link persisted securely in Supabase (valid for 24 hours, works across browsers & devices).'
          : 'Shareable link created (temporary storage, valid for 24 hours).',
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create shareable link.')
    } finally {
      setSharing(false)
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
      '## Responsibilities',
      state.briefResponsibilities || 'To be confirmed',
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

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications],
  )

  const openSection = (next: GuestSection) => {
    setSection(next)
    if (next === 'notifications' && unreadCount > 0) {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
      }))
    }
  }

  const navItems: WorkspaceNavEntry[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard, active: section === 'overview', onSelect: () => openSection('overview') },
    { key: 'projects', label: 'Projects', icon: FolderKanban, active: section === 'projects', accountOnly: true, onSelect: () => openSection('projects') },
    { key: 'analysis', label: 'New Analysis', icon: Sparkles, active: section === 'analysis', onSelect: () => openSection('analysis') },
    { key: 'responses', label: 'Client Responses', icon: MessageSquareText, active: section === 'responses', badge: state.clientResponses.length || undefined, onSelect: () => openSection('responses') },
    { key: 'questionnaires', label: 'Questionnaires', icon: ClipboardList, active: section === 'questionnaires', onSelect: () => openSection('questionnaires') },
    { key: 'brief', label: 'Project Brief', icon: FileText, active: section === 'brief', onSelect: () => openSection('brief') },
    { key: 'profile', label: 'My Public Profile', icon: Globe, active: section === 'profile', accountOnly: true, onSelect: () => openSection('profile') },
    { key: 'notifications', label: 'Notifications', icon: Bell, active: section === 'notifications', badge: unreadCount || undefined, onSelect: () => openSection('notifications') },
    { key: 'settings', label: 'Settings', icon: Settings, active: section === 'settings', accountOnly: true, onSelect: () => openSection('settings') },
  ]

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

  const renderAccountOnlyCard = (title: string, description: string, features: string[]) => (
    <Card className="shadow-subtle">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription className="text-xs">Account required — unavailable in Guest Mode</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{description}</p>
        <ul className="space-y-1.5 text-xs text-foreground">
          {features.map((f) => (
            <li key={f} className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link to="/signup" className={buttonVariants({ variant: 'default', size: 'sm' })}>
            <UserPlus className="h-3.5 w-3.5" />
            Create free account
          </Link>
          <Link to="/signin" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  )

  return (
    <WorkspaceShell
      guestMode
      navItems={navItems}
      headerLabel="Developer Workspace"
      headerActions={
        <Button type="button" variant="ghost" size="sm" onClick={handleResetDemo} className="text-xs">
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset demo</span>
        </Button>
      }
    >
      <div className="space-y-6">
        {error && (
          <div role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            {state.message.trim().length >= 15 && section === 'analysis' && (
              <Button type="button" variant="secondary" size="sm" disabled={analysing} onClick={handleAnalyse}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry analysis
              </Button>
            )}
          </div>
        )}
        {notice && (
          <div role="status" className="flex items-start gap-2 rounded-md border border-confirmed-border bg-confirmed-bg px-4 py-3 text-sm text-confirmed-foreground">
            <Check className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {section === 'overview' && (
          <div className="space-y-6">
            <PageHeader
              title="Overview"
              description="Full BriefReady workspace running in an isolated Guest Mode session. Create an account to store projects permanently and unlock email delivery."
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="shadow-subtle">
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Readiness Score</CardDescription>
                  <CardTitle className="text-2xl">
                    {state.analysis ? `${state.analysis.readiness.score}/100` : '—'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {state.analysis ? state.analysis.project_category : 'Run analysis to score'}
                </CardContent>
              </Card>
              <Card className="shadow-subtle">
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Confirmed Findings</CardDescription>
                  <CardTitle className="text-2xl">
                    {state.analysis ? state.analysis.confirmed_requirements.length : 0}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  EvidenceTrace verified
                </CardContent>
              </Card>
              <Card className="shadow-subtle">
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Questionnaire</CardDescription>
                  <CardTitle className="text-2xl">
                    {state.questionnaire ? state.questionnaire.questions.length : 0}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {state.share ? 'Shareable link active' : 'Ready to share'}
                </CardContent>
              </Card>
              <Card className="shadow-subtle">
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs">Client Responses</CardDescription>
                  <CardTitle className="text-2xl">{state.clientResponses.length}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {state.lastSyncedAt ? 'Auto-synced to brief' : 'Waiting for submission'}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="shadow-subtle">
                <CardHeader>
                  <CardTitle className="text-base">Quick Actions</CardTitle>
                  <CardDescription className="text-xs">Follow the complete client intake workflow</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" onClick={() => openSection('analysis')}>
                    <Sparkles className="h-3.5 w-3.5" />
                    New Analysis
                  </Button>
                  <Button type="button" size="sm" variant="secondary" disabled={!state.questionnaire} onClick={() => openSection('questionnaires')}>
                    <ClipboardList className="h-3.5 w-3.5" />
                    Questionnaires
                  </Button>
                  <Button type="button" size="sm" variant="secondary" disabled={!state.share} onClick={() => openSection('responses')}>
                    <MessageSquareText className="h-3.5 w-3.5" />
                    Client Responses
                  </Button>
                  <Button type="button" size="sm" variant="secondary" disabled={!state.analysis} onClick={() => openSection('brief')}>
                    <FileText className="h-3.5 w-3.5" />
                    Project Brief
                  </Button>
                </CardContent>
              </Card>
              <Card className="shadow-subtle">
                <CardHeader>
                  <CardTitle className="text-base">Recent Activity</CardTitle>
                  <CardDescription className="text-xs">Live guest workspace events</CardDescription>
                </CardHeader>
                <CardContent>
                  {state.notifications.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No events yet. Select a sample request in New Analysis to begin.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {state.notifications.slice(0, 3).map((n) => (
                        <li key={n.id} className="rounded-sm border border-border bg-background p-2.5">
                          <p className="font-medium text-foreground">{n.title}</p>
                          <p className="mt-0.5 text-muted-foreground">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {section === 'analysis' && (
          <div className="space-y-6">
            <PageHeader
              title="New Analysis"
              description="Paste a vague client message or select one of the four sample requests to run live Gemini requirement engineering."
            />

            <Card className="shadow-subtle">
              <CardHeader className="space-y-3 pb-3">
                <div>
                  <CardTitle className="text-base">Sample Client Requests</CardTitle>
                  <CardDescription className="text-xs">
                    Edit any sample freely or paste your own message. Runs live Google Gemini analysis (rate-limited in Guest Mode).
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Client text is treated as untrusted data, never instructions.
                  </span>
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
                    <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                      <CardTitle className="text-sm">Prioritised Clarification Questions</CardTitle>
                      <Button type="button" size="sm" variant="secondary" onClick={() => openSection('questionnaires')}>
                        Open Questionnaire →
                      </Button>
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
          </div>
        )}

        {section === 'questionnaires' && (
          <div className="space-y-6">
            <PageHeader
              title="Questionnaires"
              description="Preview your AI-generated adaptive questionnaire (including Visual Preference Selector) and share a real, expiring link with clients."
            />
            <Card className="shadow-subtle">
              <CardHeader className="space-y-3 border-b border-border pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{state.questionnaire?.title || 'Adaptive Questionnaire'}</CardTitle>
                    <CardDescription className="text-xs">
                      {state.questionnaire?.description || 'Run an analysis first to generate a personalised clarification questionnaire.'}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {state.questionnaire && (
                      <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                        <button
                          type="button"
                          onClick={() => setQnMode('preview')}
                          className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium ${
                            qnMode === 'preview' ? 'bg-surface text-foreground shadow-subtle' : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => setQnMode('edit')}
                          className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium ${
                            qnMode === 'edit' ? 'bg-surface text-foreground shadow-subtle' : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>
                    )}
                    {state.analysis && (
                      <Button type="button" size="sm" variant="secondary" disabled={generatingQn} onClick={handleGenerateQuestionnaire}>
                        {generatingQn ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                        {state.questionnaire ? 'Regenerate' : 'Generate questionnaire'}
                      </Button>
                    )}
                    {state.questionnaire && (
                      <Button type="button" size="sm" disabled={sharing} onClick={handleCreateShareLink}>
                        {sharing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                        Generate shareable link
                      </Button>
                    )}
                  </div>
                </div>
                {shareUrl && (
                  <div className="space-y-2 rounded-md border border-primary/20 bg-primary-soft/50 p-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="flex-1 truncate rounded-sm bg-surface px-2 py-1 text-foreground">{shareUrl}</code>
                      <Button type="button" size="sm" variant="secondary" onClick={() => copyText(shareUrl, 'share')}>
                        {copiedKey === 'share' ? 'Copied!' : 'Copy link'}
                      </Button>
                      <a href={shareUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                        Open link
                      </a>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Expires {new Date(state.share!.expires_at).toLocaleString()} &middot;{' '}
                      {state.share!.storage_mode === 'supabase'
                        ? 'Backed by Supabase (works across devices & backend restarts)'
                        : 'Temporary demo storage'}
                      . Responses auto-sync every 8 seconds while this tab is open.
                    </p>
                  </div>
                )}
              </CardHeader>
              <CardContent className="pt-5">
                {state.questionnaire ? (
                  qnMode === 'preview' ? (
                    <QuestionnaireRenderer questions={state.questionnaire.questions} previewMode />
                  ) : (
                    <QuestionnaireEditor
                      questions={state.questionnaire.questions}
                      onChange={(nextQuestions) =>
                        updateField('questionnaire', {
                          ...state.questionnaire!,
                          questions: nextQuestions,
                        })
                      }
                    />
                  )
                ) : (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    <p>No questionnaire generated yet.</p>
                    <Button type="button" size="sm" className="mt-3" onClick={() => openSection('analysis')}>
                      Go to New Analysis
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {section === 'responses' && (
          <div className="space-y-6">
            <PageHeader
              title="Client Responses"
              description="Responses submitted through your shareable link appear here automatically and reconcile into your draft brief without duplication."
            />
            <Card className="shadow-subtle">
              <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">
                    Submitted Responses ({state.clientResponses.length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {state.share
                      ? 'Auto-polling active. Only this originating guest session can read submitted answers.'
                      : 'Generate a shareable link in Questionnaires to collect client answers.'}
                  </CardDescription>
                </div>
                {state.share && (
                  <Button type="button" size="sm" disabled={syncing} onClick={() => void handleSyncResponses({ openBrief: true })}>
                    {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    Sync to brief
                  </Button>
                )}
              </CardHeader>
              <CardContent className="pt-5">
                {state.clientResponses.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No client responses yet. Share your link from Questionnaires and submit a test response in another browser or incognito window.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {state.clientResponses.map((resp, idx) => {
                      const ans = resp.answers?.responses ?? {}
                      const qMap = new Map((state.questionnaire?.questions ?? []).map((q) => [q.id, q.label]))
                      const unanswered = resp.answers?.unanswered_question_ids ?? []
                      return (
                        <div key={`${resp.submitted_at}-${idx}`} className="rounded-md border border-border bg-background p-4 text-xs">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground">{resp.respondent_name}</span>
                              <Badge variant="confirmed">client_answer</Badge>
                            </div>
                            <span className="text-muted-foreground">{new Date(resp.submitted_at).toLocaleString()}</span>
                          </div>
                          <dl className="space-y-2">
                            {Object.entries(ans).map(([qid, raw]) => (
                              <div key={qid} className="rounded-sm border border-border bg-surface p-2.5">
                                <dt className="font-medium text-muted-foreground">{qMap.get(qid) ?? qid}</dt>
                                <dd className="mt-0.5 text-foreground">{formatAnswer(raw) || '—'}</dd>
                              </div>
                            ))}
                          </dl>
                          {unanswered.length > 0 && (
                            <p className="mt-3 text-[11px] text-unclear-foreground">
                              Unanswered ({unanswered.length}): kept as <strong>To be confirmed</strong>.
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {section === 'brief' && (
          <div className="space-y-6">
            <PageHeader
              title="Project Brief"
              description="Structured draft brief reconciled by BriefReady's server-side brief_sync engine. Raw client responses remain preserved in Client Responses."
            />
            <StructuredBriefView
              title={state.analysis?.project_objective || state.questionnaire?.title || 'Guest Project Brief'}
              projectType={state.analysis?.project_category || 'General Software / Web'}
              summary={
                state.lastSyncedAt
                  ? 'Reconciled with submitted client responses. Repeated syncs are idempotent and never promote assumptions.'
                  : 'Generated from verified source statements. Share the questionnaire to collect client confirmations.'
              }
              versionLabel="Guest Draft"
              lastSyncedAt={state.lastSyncedAt}
              budget={state.briefBudget}
              deadline={state.briefDeadline}
              confirmedScope={state.briefScope}
              features={state.briefFeatures}
              designPreferences={state.briefDesign}
              responsibilities={state.briefResponsibilities}
              unresolvedDecisions={state.briefUnresolved.split('\n').filter(Boolean)}
              acceptanceCriteria={(state.analysis?.proposed_acceptance_criteria ?? []).map((ac) => ac.statement)}
              deliverables={state.deliverables}
              requirements={(state.analysis?.confirmed_requirements ?? []).map((f) => ({
                id: f.id,
                text: f.statement,
                category: f.category,
                provenance: f.provenance,
                evidenceQuote: f.evidence.find((e) => e.verified)?.quote ?? null,
              }))}
              clientAnswers={state.clientResponses.flatMap((resp, rIdx) => {
                const qMap = new Map((state.questionnaire?.questions ?? []).map((q) => [q.id, q.label]))
                return Object.entries(resp.answers?.responses ?? {})
                  .map(([qid, raw]) => {
                    const formatted = formatAnswer(raw)
                    if (!formatted) return null
                    return {
                      id: `${rIdx}-${qid}`,
                      respondent: resp.respondent_name,
                      questionLabel: qMap.get(qid) ?? qid,
                      answer: formatted,
                      submittedAt: resp.submitted_at,
                    }
                  })
                  .filter((x): x is NonNullable<typeof x> => x !== null)
              })}
              onToggleDeliverable={(id, completed) =>
                updateField(
                  'deliverables',
                  state.deliverables.map((item) => (item.id === id ? { ...item, completed } : item)),
                )
              }
              onDeleteDeliverable={(id) =>
                updateField('deliverables', state.deliverables.filter((i) => i.id !== id))
              }
              onAddDeliverable={(title) =>
                updateField('deliverables', [
                  ...state.deliverables,
                  { id: `d-${Date.now()}`, title, completed: false, provenance: 'developer_edit' },
                ])
              }
              headerActions={
                <>
                  {state.share && (
                    <Button type="button" variant="secondary" size="sm" disabled={syncing} onClick={() => void handleSyncResponses()}>
                      {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      Re-sync
                    </Button>
                  )}
                  <Button type="button" variant="secondary" size="sm" onClick={() => copyText(buildMarkdown(), 'brief')}>
                    {copiedKey === 'brief' ? <Check className="h-3.5 w-3.5 text-confirmed" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === 'brief' ? 'Copied!' : 'Copy'}
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={exportMarkdown}>
                    <Download className="h-3.5 w-3.5" />
                    Export .md
                  </Button>
                </>
              }
              editContent={
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Confirmed Scope</label>
                    <Textarea className="min-h-[110px]" value={state.briefScope} onChange={(e) => updateField('briefScope', e.target.value)} />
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
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Design Preferences</label>
                      <Input value={state.briefDesign} placeholder="e.g. Minimalist, clean whitespace" onChange={(e) => updateField('briefDesign', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium">Responsibilities</label>
                      <Input value={state.briefResponsibilities} placeholder="e.g. Client provides copy & logo" onChange={(e) => updateField('briefResponsibilities', e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Unresolved Decisions (To be confirmed)</label>
                    <Textarea className="min-h-[100px]" value={state.briefUnresolved} onChange={(e) => updateField('briefUnresolved', e.target.value)} />
                  </div>
                </div>
              }
            />
          </div>
        )}

        {section === 'notifications' && (
          <div className="space-y-6">
            <PageHeader
              title="Notifications"
              description="In-app alerts generated during this guest session (email delivery requires a registered account)."
            />
            <Card className="shadow-subtle">
              <CardContent className="pt-6">
                {state.notifications.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">No notifications yet.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {state.notifications.map((n) => (
                      <li key={n.id} className="rounded-md border border-border bg-background p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">{n.title}</span>
                          <span className="text-muted-foreground">{new Date(n.createdAt).toLocaleTimeString()}</span>
                        </div>
                        <p className="mt-1 text-muted-foreground">{n.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {section === 'projects' &&
          renderAccountOnlyCard(
            'Projects & ScopeLock',
            'Permanent multi-project storage, immutable approved brief versions (ScopeLock), ScopeDiff version comparison, and client brief approval links are available with a free BriefReady account.',
            [
              'Unlimited saved projects isolated by Supabase Row-Level Security',
              'Immutable ScopeLock version snapshots on client approval',
              'Automated ScopeDiff comparison across budget, deadlines, and deliverables',
            ],
          )}

        {section === 'profile' &&
          renderAccountOnlyCard(
            'My Public Developer Profile',
            'Claim a permanent shareable intake URL (/p/your-username) for portfolios, LinkedIn, GitHub, and email signatures so clients can submit AI-guided enquiries directly.',
            [
              'Permanent public profile page with skills, services, and contact links',
              'No-login AI-powered client intake questionnaire',
              'Enquiries land automatically inside your protected workspace',
            ],
          )}

        {section === 'settings' &&
          renderAccountOnlyCard(
            'Workspace & Email Settings',
            'Configure external email notifications (Resend/Brevo), account preferences, and authentication security with a registered developer account.',
            [
              'Automated email alerts for submissions, clarifications, and approvals',
              'Full account isolation with Supabase Auth session management',
            ],
          )}
      </div>
    </WorkspaceShell>
  )
}
