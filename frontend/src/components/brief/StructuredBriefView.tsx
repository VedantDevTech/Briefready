import { useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  Eye,
  FolderKanban,
  Info,
  Layers,
  Lock,
  MessageSquareText,
  Palette,
  Pencil,
  Server,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export interface BriefRequirementLine {
  id: string
  text: string
  provenance?: string
  evidenceQuote?: string | null
  category?: string
}

export interface BriefDeliverableItem {
  id: string
  title: string
  completed: boolean
  provenance?: string
}

export interface BriefClientAnswerEntry {
  id: string
  respondent: string
  questionLabel: string
  answer: string
  submittedAt?: string
}

export interface StructuredBriefViewProps {
  title: string
  projectType: string
  summary?: string
  versionLabel?: string
  isLocked?: boolean
  lastSyncedAt?: string | null
  budget: string
  deadline: string
  confirmedScope: string
  features: string[]
  designPreferences: string
  responsibilities: string
  infrastructure?: string
  unresolvedDecisions: string[]
  acceptanceCriteria?: string[]
  deliverables: BriefDeliverableItem[]
  requirements?: BriefRequirementLine[]
  clientAnswers?: BriefClientAnswerEntry[]
  headerActions?: ReactNode
  lockBanner?: ReactNode
  editContent?: ReactNode
  onToggleDeliverable?: (id: string, completed: boolean) => void
  onDeleteDeliverable?: (id: string) => void
  onAddDeliverable?: (title: string) => void
}

const RELATIVE_DEADLINE_RE =
  /\b(asap|soon|next\s+(week|month|quarter|year)|this\s+(week|month)|end\s+of\s+(week|month)|urgent|immediately|few\s+(days|weeks)|couple\s+(days|weeks)|maybe|tbd|to\s+be\s+confirmed|to\s+be\s+decided)\b/i

const KNOWN_STYLES = ['minimalist', 'luxury', 'corporate', 'creative', 'dark', 'elegant']

export function readableProvenance(raw?: string): { label: string; variant: 'primary' | 'confirmed' | 'unclear' | 'neutral' } {
  const norm = (raw ?? '').toLowerCase().trim()
  if (norm === 'client_message' || norm === 'original_request') {
    return { label: 'Original Request', variant: 'primary' }
  }
  if (norm === 'client_answer' || norm === 'client_confirmed') {
    return { label: 'Client Confirmed', variant: 'confirmed' }
  }
  if (norm === 'developer_edit') {
    return { label: 'Developer Edit', variant: 'neutral' }
  }
  return { label: 'To be Confirmed', variant: 'unclear' }
}

function parseRawScopeLine(raw: string, index: number): BriefRequirementLine | null {
  const trimmed = raw.trim().replace(/^[-•*]\s*/, '')
  if (!trimmed) return null
  const match = trimmed.match(/^\[([^\]]+)\]\s*(.+)$/)
  if (match) {
    return {
      id: `scope-${index}`,
      provenance: match[1].trim(),
      text: match[2].trim(),
    }
  }
  return {
    id: `scope-${index}`,
    provenance: trimmed.toLowerCase().includes('to be confirmed') ? 'ai_suggestion' : 'client_message',
    text: trimmed,
  }
}

function parseDesignStyles(raw: string): { styles: string[]; notes: string; refs: string[] } {
  const lower = raw.toLowerCase()
  const styles = KNOWN_STYLES.filter((s) => lower.includes(s))
  const refs = raw.match(/https?:\/\/[^\s|,)]+/g) ?? []
  const cleaned = raw
    .replace(/Styles?:\s*[^|]+/gi, '')
    .replace(/References?:\s*[^|]+/gi, '')
    .replace(/Refs?:\s*[^|]+/gi, '')
    .replace(/Notes?:\s*/gi, '')
    .replace(/\|/g, ' ')
    .trim()
  return { styles, notes: cleaned, refs }
}

function cleanDisplayText(raw: string): string {
  return raw
    .replace(/\(client_answer from ([^)]+)\)/gi, '(from $1)')
    .replace(/\(source:\s*client_message\)/gi, '(Original Request)')
    .replace(/\(source:\s*ai_suggestion\)/gi, '(To be Confirmed)')
    .replace(/^\[([^\]]+)\]\s*/, '')
    .trim()
}

export function StructuredBriefView({
  title,
  projectType,
  summary,
  versionLabel,
  isLocked = false,
  lastSyncedAt,
  budget,
  deadline,
  confirmedScope,
  features,
  designPreferences,
  responsibilities,
  infrastructure,
  unresolvedDecisions,
  acceptanceCriteria = [],
  deliverables,
  requirements,
  clientAnswers = [],
  headerActions,
  lockBanner,
  editContent,
  onToggleDeliverable,
  onDeleteDeliverable,
  onAddDeliverable,
}: StructuredBriefViewProps) {
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [newDeliv, setNewDeliv] = useState('')

  const dedupedRequirements = useMemo(() => {
    const source: BriefRequirementLine[] =
      requirements && requirements.length > 0
        ? requirements
        : confirmedScope
            .split('\n')
            .map((line, i) => parseRawScopeLine(line, i))
            .filter((x): x is BriefRequirementLine => x !== null)

    const seen = new Set<string>()
    return source.filter((item) => {
      const key = item.text.toLowerCase().trim()
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [requirements, confirmedScope])

  const dedupedFeatures = useMemo(() => {
    const seen = new Set<string>()
    return features.filter((f) => {
      const key = f.toLowerCase().trim()
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [features])

  const dedupedUnresolved = useMemo(() => {
    const seen = new Set<string>()
    return unresolvedDecisions
      .map((u) => u.trim())
      .filter((u) => {
        const key = u.toLowerCase()
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
      })
  }, [unresolvedDecisions])

  const isRelativeDeadline = useMemo(
    () => RELATIVE_DEADLINE_RE.test(deadline || ''),
    [deadline],
  )
  const isBudgetTbc = !budget.trim() || /to be confirmed|tbd|conflicting/i.test(budget)
  const isDeadlineTbc = !deadline.trim() || /to be confirmed|tbd|conflicting/i.test(deadline)
  const parsedDesign = useMemo(() => parseDesignStyles(designPreferences), [designPreferences])

  const toggleEvidence = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="space-y-5">
      {/* Project Summary Header */}
      <Card className="shadow-subtle">
        <CardHeader className="space-y-4 border-b border-border pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg sm:text-xl">{title}</CardTitle>
                {versionLabel && (
                  <Badge variant={isLocked ? 'confirmed' : 'primary'}>
                    {isLocked && <Lock className="mr-1 h-3 w-3" />}
                    {versionLabel}
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs sm:text-sm">
                {summary || 'Structured project brief combining verified original statements and explicit client answers.'}
              </CardDescription>
              {lastSyncedAt && (
                <p className="text-[11px] text-muted-foreground">
                  Last synced: {new Date(lastSyncedAt).toLocaleString()}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editContent && (
                <div className="inline-flex rounded-md border border-border bg-background p-0.5">
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'view' ? 'bg-surface text-foreground shadow-subtle' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'edit' ? 'bg-surface text-foreground shadow-subtle' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Brief
                  </button>
                </div>
              )}
              {headerActions}
            </div>
          </div>

          {lockBanner}
        </CardHeader>

        {/* 4 Structured Summary Cards */}
        <CardContent className="pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-border bg-background p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <CircleDollarSign className="h-3.5 w-3.5 text-primary" />
                Budget
              </div>
              <p className="mt-1.5 break-words text-sm font-semibold text-foreground">
                {cleanDisplayText(budget) || 'To be confirmed'}
              </p>
              <div className="mt-1.5">
                <Badge variant={isBudgetTbc ? 'unclear' : 'confirmed'}>
                  {isBudgetTbc ? 'To be Confirmed' : 'Client Confirmed'}
                </Badge>
              </div>
            </div>

            <div className="rounded-md border border-border bg-background p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <CalendarClock className="h-3.5 w-3.5 text-primary" />
                Deadline
              </div>
              <p className="mt-1.5 break-words text-sm font-semibold text-foreground">
                {cleanDisplayText(deadline) || 'To be confirmed'}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                <Badge variant={isDeadlineTbc || isRelativeDeadline ? 'unclear' : 'confirmed'}>
                  {isRelativeDeadline
                    ? 'Relative — Exact Date TBC'
                    : isDeadlineTbc
                      ? 'To be Confirmed'
                      : 'Client Confirmed'}
                </Badge>
              </div>
            </div>

            <div className="rounded-md border border-border bg-background p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <FolderKanban className="h-3.5 w-3.5 text-primary" />
                Project Type
              </div>
              <p className="mt-1.5 break-words text-sm font-semibold text-foreground">
                {projectType || 'General Software / Web'}
              </p>
              <div className="mt-1.5">
                <Badge variant="neutral">Structured Scope</Badge>
              </div>
            </div>

            <div className="rounded-md border border-border bg-background p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Info className="h-3.5 w-3.5 text-primary" />
                Clarification Status
              </div>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {dedupedRequirements.length} confirmed &middot; {dedupedUnresolved.length} unresolved
              </p>
              <div className="mt-1.5">
                <Badge variant={dedupedUnresolved.length > 0 ? 'unclear' : 'confirmed'}>
                  {dedupedUnresolved.length > 0 ? 'Needs Clarification' : 'Clarified'}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {mode === 'edit' && editContent ? (
        <Card className="shadow-subtle">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Edit Project Brief</CardTitle>
            <CardDescription className="text-xs">
              Review and refine sections before sharing or locking scope. Changes respect ScopeLock rules.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">{editContent}</CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Confirmed Requirements with expandable evidence */}
          <Card className="shadow-subtle">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Confirmed Requirements ({dedupedRequirements.length})</CardTitle>
              <CardDescription className="text-xs">
                Deduplicated requirements backed by original client statements or explicit client answers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {dedupedRequirements.length === 0 ? (
                <p className="text-sm text-muted-foreground">No confirmed requirements yet — unresolved items remain below.</p>
              ) : (
                <ul className="space-y-2.5">
                  {dedupedRequirements.map((req) => {
                    const prov = readableProvenance(req.provenance)
                    const expanded = Boolean(expandedIds[req.id])
                    const hasEvidence = Boolean(req.evidenceQuote)
                    return (
                      <li key={req.id} className="rounded-md border border-border bg-background p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-sm font-medium text-foreground">{req.text}</p>
                            {req.category && (
                              <p className="text-[11px] text-muted-foreground">{req.category}</p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Badge variant={prov.variant}>{prov.label}</Badge>
                            {hasEvidence && (
                              <button
                                type="button"
                                onClick={() => toggleEvidence(req.id)}
                                className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                              >
                                {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                Evidence
                              </button>
                            )}
                          </div>
                        </div>
                        {expanded && req.evidenceQuote && (
                          <blockquote className="mt-2.5 rounded-sm border-l-2 border-primary bg-surface px-3 py-2 text-xs italic text-muted-foreground">
                            &ldquo;{req.evidenceQuote}&rdquo;
                          </blockquote>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Features & Design Preferences */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers className="h-4 w-4 text-primary" />
                  Features ({dedupedFeatures.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {dedupedFeatures.length === 0 ? (
                  <p className="text-sm text-muted-foreground">To be confirmed.</p>
                ) : (
                  <ul className="space-y-2 text-sm text-foreground">
                    {dedupedFeatures.map((feat, i) => (
                      <li key={`${feat}-${i}`} className="flex items-start gap-2 rounded-sm border border-border bg-background px-3 py-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Palette className="h-4 w-4 text-primary" />
                  Design Preferences
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {parsedDesign.styles.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {parsedDesign.styles.map((style) => (
                      <span
                        key={style}
                        className="inline-flex items-center rounded-md border border-primary/25 bg-primary-soft px-3 py-1.5 text-xs font-semibold capitalize text-primary"
                      >
                        {style}
                      </span>
                    ))}
                  </div>
                )}
                {parsedDesign.notes && (
                  <p className="whitespace-pre-wrap text-sm text-foreground">{cleanDisplayText(parsedDesign.notes)}</p>
                )}
                {parsedDesign.refs.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Reference URLs</p>
                    {parsedDesign.refs.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer" className="block break-all text-xs text-primary hover:underline">
                        {url}
                      </a>
                    ))}
                  </div>
                )}
                {!designPreferences.trim() && (
                  <p className="text-sm text-muted-foreground">To be confirmed — send Visual Preference Selector to clarify.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Deliverables Checklist */}
          <Card className="shadow-subtle">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckSquare className="h-4 w-4 text-primary" />
                Deliverables Checklist ({deliverables.filter((d) => d.completed).length}/{deliverables.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {deliverables.length === 0 ? (
                <p className="text-sm text-muted-foreground">To be confirmed — no deliverables added yet.</p>
              ) : (
                deliverables.map((d) => {
                  const prov = readableProvenance(d.provenance)
                  return (
                    <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2.5">
                      <label className="flex min-w-0 flex-1 items-center gap-2.5 text-sm">
                        <input
                          type="checkbox"
                          disabled={isLocked || !onToggleDeliverable}
                          checked={d.completed}
                          onChange={(e) => onToggleDeliverable?.(d.id, e.target.checked)}
                        />
                        <span className={d.completed ? 'line-through text-muted-foreground' : 'text-foreground'}>
                          {d.title}
                        </span>
                      </label>
                      <div className="flex items-center gap-2">
                        <Badge variant={prov.variant}>{prov.label}</Badge>
                        {!isLocked && onDeleteDeliverable && (
                          <Button type="button" variant="ghost" size="icon" onClick={() => onDeleteDeliverable(d.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
              {!isLocked && onAddDeliverable && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <Input
                    className="flex-1"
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
                      onAddDeliverable(newDeliv.trim())
                      setNewDeliv('')
                    }}
                  >
                    Add
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Infrastructure & Responsibilities */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Server className="h-4 w-4 text-primary" />
                  Infrastructure &amp; Hosting
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-foreground">
                  {infrastructure?.trim() || 'To be confirmed — hosting provider, domain, and deployment ownership pending.'}
                </p>
              </CardContent>
            </Card>

            <Card className="shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-primary" />
                  Responsibilities
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-foreground">
                  {cleanDisplayText(responsibilities) || 'To be confirmed — content, assets, and sign-off responsibilities pending.'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Complete Client Answers (No Truncation) */}
          {clientAnswers.length > 0 && (
            <Card className="shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquareText className="h-4 w-4 text-primary" />
                  Complete Client Answers ({clientAnswers.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Full, untruncated client responses synced from the questionnaire.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5">
                  {clientAnswers.map((ans) => (
                    <div key={ans.id} className="rounded-md border border-border bg-background p-3.5 text-sm">
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">{ans.questionLabel}</span>
                        <Badge variant="confirmed">Client Confirmed</Badge>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-foreground">{ans.answer}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Answered by {ans.respondent}
                        {ans.submittedAt ? ` · ${new Date(ans.submittedAt).toLocaleString()}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Unresolved & Conflicting Decisions */}
          <Card className="shadow-subtle">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-unclear" />
                Unresolved &amp; Conflicting Decisions ({dedupedUnresolved.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Assumptions are never promoted into confirmed scope. Resolve these with the client before locking.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {dedupedUnresolved.length === 0 ? (
                <p className="text-sm text-confirmed-foreground">All tracked decisions are currently resolved.</p>
              ) : (
                <ul className="space-y-2">
                  {dedupedUnresolved.map((item, idx) => {
                    const isConflict = /conflict/i.test(item)
                    return (
                      <li
                        key={`${idx}-${item}`}
                        className={`flex flex-wrap items-start justify-between gap-2 rounded-md border px-3.5 py-2.5 text-sm ${
                          isConflict
                            ? 'border-missing-border bg-missing-bg/50 text-missing-foreground'
                            : 'border-unclear-border bg-unclear-bg/50 text-unclear-foreground'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2">
                          {isConflict ? (
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          )}
                          <span className="whitespace-pre-wrap break-words">{cleanDisplayText(item)}</span>
                        </div>
                        <Badge variant={isConflict ? 'missing' : 'unclear'}>
                          {isConflict ? 'Conflict — TBC' : 'To be Confirmed'}
                        </Badge>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Proposed Acceptance Criteria */}
          {acceptanceCriteria.length > 0 && (
            <Card className="shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Proposed Acceptance Criteria</CardTitle>
                <CardDescription className="text-xs">
                  Always require explicit developer &amp; client approval.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm text-foreground">
                  {acceptanceCriteria.map((ac, i) => (
                    <li key={`${ac}-${i}`} className="flex items-start justify-between gap-2 rounded-sm border border-border bg-background px-3 py-2">
                      <span>{ac}</span>
                      <Badge variant="unclear">To be Confirmed</Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
