import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  CheckSquare,
  Copy,
  Download,
  GitCompareArrows,
  Link2,
  Loader2,
  Lock,
  Plus,
  Save,
  SearchCheck,
  Trash2,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getPublicAppOrigin } from '@/lib/urls'
import { useRealtimeTable } from '@/hooks/useRealtimeTable'
import {
  getProjectById,
  updateProjectStatus,
  type ProjectRecord,
} from '@/services/projects'
import {
  briefToMarkdown,
  createBriefReviewToken,
  createBriefVersion,
  fetchScopeDiff,
  listBriefVersions,
  syncBriefFromResponses,
  updateBriefVersion,
} from '@/services/briefs'
import type {
  BriefContent,
  BriefVersionRecord,
  DeliverableCheckItem,
  ScopeDiffResponse,
} from '@/types/brief'
import type { ProjectWorkflowStatus } from '@/types'

const STATUS_OPTIONS: { value: ProjectWorkflowStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'analysing', label: 'Analysing' },
  { value: 'awaiting_client', label: 'Awaiting client' },
  { value: 'in_review', label: 'In review' },
  { value: 'approved_locked', label: 'Approved & locked' },
]

const EMPTY_CONTENT: BriefContent = {
  confirmed_scope: '',
  features: [],
  design_preferences: '',
  budget: '',
  deadline: '',
  responsibilities: '',
  unresolved_decisions: [],
}

export function ProjectWorkspacePage() {
  const { projectId } = useParams()
  const { session } = useAuth()
  useDocumentTitle('Project Workspace')

  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [briefs, setBriefs] = useState<BriefVersionRecord[]>([])
  const [activeBriefId, setActiveBriefId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Editable draft state
  const [summary, setSummary] = useState('')
  const [content, setContent] = useState<BriefContent>(EMPTY_CONTENT)
  const [featuresText, setFeaturesText] = useState('')
  const [unresolvedText, setUnresolvedText] = useState('')
  const [acceptanceText, setAcceptanceText] = useState('')
  const [deliverables, setDeliverables] = useState<DeliverableCheckItem[]>([])
  const [newDelivTitle, setNewDelivTitle] = useState('')

  // Share & ScopeDiff state
  const [reviewUrl, setReviewUrl] = useState<string | null>(null)
  const [diffFrom, setDiffFrom] = useState<number>(1)
  const [diffTo, setDiffTo] = useState<number>(2)
  const [scopeDiff, setScopeDiff] = useState<ScopeDiffResponse | null>(null)

  const hydrateBrief = (brief: BriefVersionRecord) => {
    setActiveBriefId(brief.id)
    setSummary(brief.summary ?? '')
    const c = brief.content ?? EMPTY_CONTENT
    setContent({
      confirmed_scope: c.confirmed_scope ?? '',
      features: c.features ?? [],
      design_preferences: c.design_preferences ?? '',
      budget: c.budget ?? '',
      deadline: c.deadline ?? '',
      responsibilities: c.responsibilities ?? '',
      unresolved_decisions: c.unresolved_decisions ?? [],
    })
    setFeaturesText((c.features ?? []).join('\n'))
    setUnresolvedText((c.unresolved_decisions ?? []).join('\n'))
    setAcceptanceText((brief.acceptance_criteria ?? []).join('\n'))
    setDeliverables(brief.deliverables ?? [])
    setReviewUrl(null)
  }

  const loadWorkspace = useCallback(async () => {
    if (!projectId) return
    setLoading(true)
    setError(null)
    try {
      const proj = await getProjectById(projectId)
      setProject(proj)
      if (!proj) {
        setError('Project not found or you do not have access.')
        return
      }
      if (session?.access_token) {
        const versions = await listBriefVersions(projectId, session.access_token)
        setBriefs(versions)
        if (versions.length > 0 && !activeBriefId) {
          hydrateBrief(versions[0])
        }
        if (versions.length >= 2) {
          setDiffFrom(versions[versions.length - 1].version_number)
          setDiffTo(versions[0].version_number)
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace.')
    } finally {
      setLoading(false)
    }
  }, [projectId, session?.access_token, activeBriefId])

  useEffect(() => {
    loadWorkspace()
  }, [loadWorkspace])

  useRealtimeTable('brief_versions', () => {
    if (projectId && session?.access_token) {
      listBriefVersions(projectId, session.access_token)
        .then(setBriefs)
        .catch(() => {})
    }
  })

  const activeBrief = briefs.find((b) => b.id === activeBriefId) ?? null
  const isLocked = Boolean(activeBrief?.is_locked)

  const splitLines = (text: string) =>
    text.split('\n').map((s) => s.trim()).filter(Boolean)

  const handleCreateDraft = async (cloneFromActive = false) => {
    if (!projectId || !session?.access_token) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const created = await createBriefVersion(projectId, session.access_token, {
        summary: cloneFromActive ? summary : 'Initial project brief draft',
        content: cloneFromActive
          ? {
              ...content,
              features: splitLines(featuresText),
              unresolved_decisions: splitLines(unresolvedText),
            }
          : EMPTY_CONTENT,
        deliverables: cloneFromActive ? deliverables : [],
        acceptance_criteria: cloneFromActive ? splitLines(acceptanceText) : [],
      })
      setBriefs((prev) => [created, ...prev])
      hydrateBrief(created)
      setNotice(`Created new draft version v${created.version_number}.`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create draft version.')
    } finally {
      setSaving(false)
    }
  }

  const handleSyncFromResponses = async () => {
    if (!projectId || !session?.access_token) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const created = await syncBriefFromResponses(projectId, session.access_token)
      setBriefs((prev) => [created, ...prev])
      hydrateBrief(created)
      setNotice(
        `Synced verified findings and client responses into new draft v${created.version_number}. Unanswered items remain marked To be confirmed.`,
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to sync from client responses.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveBrief = async () => {
    if (!projectId || !activeBrief || !session?.access_token || isLocked) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateBriefVersion(projectId, activeBrief.id, session.access_token, {
        summary,
        content: {
          ...content,
          features: splitLines(featuresText),
          unresolved_decisions: splitLines(unresolvedText),
        },
        deliverables,
        acceptance_criteria: splitLines(acceptanceText),
      })
      setBriefs((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))
      setNotice(`Saved draft v${updated.version_number}.`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save brief.')
    } finally {
      setSaving(false)
    }
  }

  const handleGenerateReviewLink = async () => {
    if (!projectId || !activeBrief || !session?.access_token) return
    setError(null)
    try {
      const token = await createBriefReviewToken(projectId, activeBrief.id, session.access_token)
      const url = `${getPublicAppOrigin()}/brief/${token.access_token}`
      setReviewUrl(url)
      setNotice('Secure client brief review link generated. Copy it now — shown once.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate review link.')
    }
  }

  const handleCopyMarkdown = async () => {
    if (!project || !activeBrief) return
    await navigator.clipboard.writeText(briefToMarkdown(project.title, {
      ...activeBrief,
      summary,
      content: { ...content, features: splitLines(featuresText), unresolved_decisions: splitLines(unresolvedText) },
      deliverables,
      acceptance_criteria: splitLines(acceptanceText),
    }))
    setNotice('Brief copied to clipboard as Markdown.')
  }

  const handleExportMarkdown = () => {
    if (!project || !activeBrief) return
    const md = briefToMarkdown(project.title, {
      ...activeBrief,
      summary,
      content: { ...content, features: splitLines(featuresText), unresolved_decisions: splitLines(unresolvedText) },
      deliverables,
      acceptance_criteria: splitLines(acceptanceText),
    })
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${project.title.toLowerCase().replace(/\s+/g, '-')}-brief-v${activeBrief.version_number}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleRunScopeDiff = async () => {
    if (!projectId || !session?.access_token) return
    setError(null)
    try {
      const diff = await fetchScopeDiff(projectId, diffFrom, diffTo, session.access_token)
      setScopeDiff(diff)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to compute ScopeDiff.')
    }
  }

  const handleStatusChange = async (nextStatus: ProjectWorkflowStatus) => {
    if (!project) return
    try {
      const updated = await updateProjectStatus(project.id, nextStatus)
      setProject(updated)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update status.')
    }
  }

  const addDeliverable = () => {
    const title = newDelivTitle.trim()
    if (!title || isLocked) return
    setDeliverables((prev) => [
      ...prev,
      { id: `d-${Date.now()}`, title, completed: false, confirmed: true, provenance: 'developer_edit' },
    ])
    setNewDelivTitle('')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        Loading project workspace…
      </div>
    )
  }

  if (!project) {
    return (
      <div role="alert" className="rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground">
        {error ?? 'Project not found.'}
      </div>
    )
  }

  return (
    <div className="space-y-6">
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

      {/* Project header */}
      <Card className="shadow-subtle">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">{project.title}</CardTitle>
            <CardDescription>
              {project.client_name || 'No client name'} &middot; Channel: {project.source_channel.replace('_', ' ')}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">
              Readiness: {project.readiness_score !== null ? `${project.readiness_score}/100` : 'Pending'}
            </Badge>
            <select
              aria-label="Project status"
              value={project.status}
              onChange={(e) => handleStatusChange(e.target.value as ProjectWorkflowStatus)}
              className="h-9 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </CardHeader>
      </Card>

      {/* Original Client Request */}
      <Card className="shadow-subtle">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <SearchCheck className="h-4 w-4 text-primary" />
            Original Client Request (Verbatim)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap rounded-md border border-border bg-background p-4 text-sm text-foreground">
            {project.original_message || 'No original client message stored yet.'}
          </p>
        </CardContent>
      </Card>

      {/* Editable Brief Versions & ScopeLock */}
      <Card className="shadow-subtle">
        <CardHeader className="space-y-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Project Brief Versions &amp; ScopeLock</CardTitle>
              <CardDescription className="text-xs">
                Approved versions are immutable. Subsequent edits always create a new draft version.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" size="sm" disabled={saving} onClick={handleSyncFromResponses}>
                Sync from responses
              </Button>
              <Button type="button" size="sm" disabled={saving} onClick={() => handleCreateDraft(Boolean(activeBrief))}>
                <Plus className="h-4 w-4" />
                {activeBrief ? 'New Draft Version' : 'Create Brief Draft'}
              </Button>
            </div>
          </div>

          {briefs.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {briefs.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => hydrateBrief(b)}
                  className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-medium ${
                    b.id === activeBriefId
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {b.is_locked && <Lock className="h-3 w-3" />}
                  v{b.version_number} ({b.status})
                </button>
              ))}
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          {!activeBrief ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No brief versions yet. Click <strong>Create Brief Draft</strong> to start finalising scope.
            </p>
          ) : (
            <>
              {isLocked && (
                <div className="flex items-center gap-2 rounded-md border border-confirmed-border bg-confirmed-bg px-3.5 py-2.5 text-xs text-confirmed-foreground">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    <strong>ScopeLock active:</strong> Brief v{activeBrief.version_number} was approved and locked. Click <strong>New Draft Version</strong> to propose changes.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={handleCopyMarkdown}>
                  <Copy className="h-3.5 w-3.5" />
                  Copy brief
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={handleExportMarkdown}>
                  <Download className="h-3.5 w-3.5" />
                  Export .md
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={handleGenerateReviewLink}>
                  <Link2 className="h-3.5 w-3.5" />
                  Client review link
                </Button>
              </div>

              {reviewUrl && (
                <div className="flex items-center gap-2 rounded-sm border border-primary/20 bg-primary-soft/50 p-2 text-xs">
                  <input readOnly value={reviewUrl} className="flex-1 bg-transparent outline-none" />
                  <Button type="button" size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(reviewUrl)}>
                    Copy
                  </Button>
                </div>
              )}

              <div className="grid gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Summary</label>
                  <Input disabled={isLocked} value={summary} onChange={(e) => setSummary(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Confirmed Project Scope</label>
                  <Textarea disabled={isLocked} value={content.confirmed_scope} onChange={(e) => setContent({ ...content, confirmed_scope: e.target.value })} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Budget (explicitly provided)</label>
                    <Input disabled={isLocked} placeholder="e.g. $8,000 USD or To be confirmed" value={content.budget} onChange={(e) => setContent({ ...content, budget: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Timeline / Deadline</label>
                    <Input disabled={isLocked} placeholder="e.g. 2027-03-15 or To be confirmed" value={content.deadline} onChange={(e) => setContent({ ...content, deadline: e.target.value })} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Features (one per line)</label>
                    <Textarea disabled={isLocked} value={featuresText} onChange={(e) => setFeaturesText(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Acceptance Criteria (one per line)</label>
                    <Textarea disabled={isLocked} value={acceptanceText} onChange={(e) => setAcceptanceText(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Design Preferences</label>
                    <Textarea disabled={isLocked} value={content.design_preferences} onChange={(e) => setContent({ ...content, design_preferences: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Responsibilities</label>
                    <Textarea disabled={isLocked} value={content.responsibilities} onChange={(e) => setContent({ ...content, responsibilities: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Unresolved Decisions (one per line)</label>
                  <Textarea disabled={isLocked} value={unresolvedText} onChange={(e) => setUnresolvedText(e.target.value)} />
                </div>

                {/* Interactive Deliverables Checklist */}
                <div className="space-y-2 rounded-md border border-border bg-background p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <CheckSquare className="h-4 w-4 text-primary" />
                    Interactive Deliverables Checklist
                  </p>
                  {deliverables.map((d) => (
                    <div key={d.id} className="flex items-center justify-between gap-2 text-sm">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          disabled={isLocked}
                          checked={d.completed}
                          onChange={(e) =>
                            setDeliverables((prev) =>
                              prev.map((item) =>
                                item.id === d.id ? { ...item, completed: e.target.checked } : item,
                              ),
                            )
                          }
                        />
                        <span className={d.completed ? 'line-through text-muted-foreground' : 'text-foreground'}>
                          {d.title}
                        </span>
                      </label>
                      {!isLocked && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeliverables((prev) => prev.filter((item) => item.id !== d.id))}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  ))}
                  {!isLocked && (
                    <div className="flex gap-2 pt-2">
                      <Input
                        placeholder="Add deliverable..."
                        value={newDelivTitle}
                        onChange={(e) => setNewDelivTitle(e.target.value)}
                      />
                      <Button type="button" variant="secondary" size="sm" onClick={addDeliverable}>
                        Add
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {!isLocked && (
                <div className="flex justify-end border-t border-border pt-4">
                  <Button type="button" disabled={saving} onClick={handleSaveBrief}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save Draft v{activeBrief.version_number}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ScopeDiff viewer */}
      {briefs.length >= 2 && (
        <Card className="shadow-subtle">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <GitCompareArrows className="h-4 w-4 text-primary" />
              ScopeDiff — Compare Versions
            </CardTitle>
            <CardDescription className="text-xs">
              Highlights added, removed, and modified requirements without inventing cost or timeline estimates.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={diffFrom}
                onChange={(e) => setDiffFrom(Number(e.target.value))}
                className="h-9 rounded-sm border border-border bg-surface px-2.5 text-xs"
              >
                {briefs.map((b) => (
                  <option key={b.id} value={b.version_number}>From v{b.version_number}</option>
                ))}
              </select>
              <select
                value={diffTo}
                onChange={(e) => setDiffTo(Number(e.target.value))}
                className="h-9 rounded-sm border border-border bg-surface px-2.5 text-xs"
              >
                {briefs.map((b) => (
                  <option key={b.id} value={b.version_number}>To v{b.version_number}</option>
                ))}
              </select>
              <Button type="button" variant="secondary" size="sm" onClick={handleRunScopeDiff}>
                Compare Versions
              </Button>
            </div>

            {scopeDiff && (
              <div className="space-y-3">
                {scopeDiff.impact_flags.length > 0 && (
                  <div className="rounded-md border border-unclear-border bg-unclear-bg p-3 text-xs text-unclear-foreground">
                    <p className="font-semibold">Developer review flags:</p>
                    <ul className="mt-1 list-disc pl-4">
                      {scopeDiff.impact_flags.map((flag, i) => (
                        <li key={i}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {scopeDiff.changes.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No structured changes between v{scopeDiff.from_version} and v{scopeDiff.to_version}.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {scopeDiff.changes.map((ch, i) => (
                      <li key={i} className="rounded-sm border border-border bg-background p-2.5">
                        <Badge
                          variant={
                            ch.change_type === 'added'
                              ? 'confirmed'
                              : ch.change_type === 'removed'
                                ? 'missing'
                                : 'unclear'
                          }
                          className="mr-2"
                        >
                          {ch.change_type}
                        </Badge>
                        <span className="font-semibold text-foreground">{ch.section}:</span>{' '}
                        {ch.before && <span className="line-through text-muted-foreground">{ch.before}</span>}
                        {ch.before && ch.after && <span className="mx-1">→</span>}
                        {ch.after && <span className="text-foreground">{ch.after}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-[11px] text-muted-foreground">{scopeDiff.disclaimer}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
