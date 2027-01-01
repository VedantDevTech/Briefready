import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  ClipboardList,
  Copy,
  Eye,
  Link2,
  Loader2,
  Pencil,
  Save,
  Sparkles,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/EmptyState'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { QuestionnaireRenderer } from '@/components/questionnaire/QuestionnaireRenderer'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getPublicAppOrigin } from '@/lib/urls'
import { listProjects, type ProjectRecord } from '@/services/projects'
import {
  createShareToken,
  fetchPublicQuestionnaire,
  generateQuestionnaire,
  listQuestionnaires,
  updateQuestionnaire,
} from '@/services/questionnaires'
import type { QuestionnaireQuestionSchema, QuestionnaireRecord } from '@/types/questionnaire'

export function QuestionnairesPage() {
  useDocumentTitle('Questionnaires')
  const { session } = useAuth()
  const [projects, setProjects] = useState<ProjectRecord[]>([])
  const [questionnaires, setQuestionnaires] = useState<QuestionnaireRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [includeVisual, setIncludeVisual] = useState(true)
  const [generating, setGenerating] = useState(false)

  const [activeId, setActiveId] = useState<string | null>(null)
  const [mode, setMode] = useState<'edit' | 'preview'>('preview')
  const [draftTitle, setDraftTitle] = useState('')
  const [draftDescription, setDraftDescription] = useState('')
  const [draftStatus, setDraftStatus] = useState<'draft' | 'active' | 'closed'>('draft')
  const [draftQuestions, setDraftQuestions] = useState<QuestionnaireQuestionSchema[]>([])
  const [saving, setSaving] = useState(false)
  const [shareLink, setShareLink] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [projData, qData] = await Promise.all([listProjects(), listQuestionnaires()])
      setProjects(projData)
      setQuestionnaires(qData)
      if (projData.length > 0 && !selectedProjectId) setSelectedProjectId(projData[0].id)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load questionnaires.')
    } finally {
      setLoading(false)
    }
  }, [selectedProjectId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const selectQuestionnaire = (q: QuestionnaireRecord) => {
    setActiveId(q.id)
    setDraftTitle(q.title)
    setDraftDescription(q.description)
    setDraftStatus(q.status)
    setDraftQuestions(q.questions)
    setShareLink(null)
    setMode('preview')
  }

  const handleGenerate = async () => {
    if (!session?.access_token || !selectedProjectId) return
    const proj = projects.find((p) => p.id === selectedProjectId)
    if (!proj) return

    setGenerating(true)
    setError(null)
    setNotice(null)
    try {
      const created = await generateQuestionnaire({
        project_id: proj.id,
        project_title: proj.title,
        project_category: 'Web / Software Project',
        include_visual_preferences: includeVisual,
        access_token: session.access_token,
      })
      setQuestionnaires((prev) => [created, ...prev])
      selectQuestionnaire(created)
      setNotice('Personalised questionnaire generated and saved as draft.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate questionnaire.')
    } finally {
      setGenerating(false)
    }
  }

  const handleSave = async () => {
    if (!session?.access_token || !activeId) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateQuestionnaire({
        questionnaire_id: activeId,
        title: draftTitle,
        description: draftDescription,
        questions: draftQuestions,
        status: draftStatus,
        access_token: session.access_token,
      })
      setQuestionnaires((prev) => prev.map((q) => (q.id === updated.id ? updated : q)))
      setNotice('Questionnaire changes saved.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save questionnaire.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreateShareLink = async (q: QuestionnaireRecord) => {
    if (!session?.access_token) return
    const currentStatus = activeId === q.id ? draftStatus : q.status
    if (currentStatus === 'closed') {
      setError('This questionnaire is closed. Change its status to Draft or Active and save before sharing a link.')
      return
    }
    setError(null)
    setNotice(null)
    try {
      // Save any unsaved edits AND publish to active before minting a shareable token
      const saved = await updateQuestionnaire({
        questionnaire_id: q.id,
        title: activeId === q.id ? draftTitle : q.title,
        description: activeId === q.id ? draftDescription : q.description,
        questions: activeId === q.id ? draftQuestions : q.questions,
        status: 'active',
        access_token: session.access_token,
      })
      setQuestionnaires((prev) => prev.map((item) => (item.id === saved.id ? saved : item)))
      if (activeId === saved.id) setDraftStatus('active')

      const tokenResp = await createShareToken({
        project_id: saved.project_id,
        questionnaire_id: saved.id,
        ttl_hours: 168,
        max_uses: 1,
        access_token: session.access_token,
      })

      // Verify the public link resolves cleanly before displaying it to the developer
      await fetchPublicQuestionnaire(tokenResp.access_token)

      const url = `${getPublicAppOrigin()}/q/${tokenResp.access_token}`
      setShareLink(url)
      setNotice(
        `Questionnaire published & verified. Expiring link created (expires ${new Date(tokenResp.expires_at).toLocaleString()}). Copy it now — the token is only shown once.`,
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to publish and generate shareable link.')
    }
  }

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const handleCopyQuestions = () => {
    const formatted = draftQuestions
      .map((q, idx) => `${idx + 1}. ${q.label}${q.validation_rules.required ? ' *' : ''}${q.description ? `\n   ${q.description}` : ''}`)
      .join('\n\n')
    copyText(`${draftTitle}\n\n${formatted}`, 'questions')
  }

  const activeQuestionnaire = questionnaires.find((q) => q.id === activeId) ?? null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Questionnaires"
        description="Generate, edit, preview, and securely share AI-personalised adaptive client questionnaires."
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

      {notice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-confirmed-border bg-confirmed-bg px-4 py-3 text-sm text-confirmed-foreground"
        >
          <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Generator bar */}
      <Card className="shadow-subtle">
        <CardHeader>
          <CardTitle className="text-sm">Generate Personalised Questionnaire</CardTitle>
          <CardDescription className="text-xs">
            Uses your project&apos;s unresolved findings in Supabase and calls Gemini (requires GEMINI_API_KEY).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            aria-label="Select project"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="h-10 flex-1 rounded-sm border border-border bg-surface px-3 text-sm text-foreground"
          >
            {projects.length === 0 && <option value="">No projects yet</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input
              type="checkbox"
              checked={includeVisual}
              onChange={(e) => setIncludeVisual(e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary"
            />
            Include visual style selector
          </label>
          <Button
            type="button"
            disabled={!selectedProjectId || generating}
            onClick={handleGenerate}
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Generate
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          Loading questionnaires…
        </div>
      ) : questionnaires.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No questionnaires generated yet"
          description="Select a project above to generate an adaptive questionnaire from its unclear and missing requirements."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sidebar list */}
          <div className="space-y-2.5 lg:col-span-4">
            {questionnaires.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => selectQuestionnaire(q)}
                className={`w-full rounded-md border p-3.5 text-left transition-colors ${
                  q.id === activeId
                    ? 'border-primary bg-primary-soft/50'
                    : 'border-border bg-surface hover:border-primary/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">{q.title}</span>
                  <Badge variant={q.status === 'active' ? 'confirmed' : 'neutral'}>
                    {q.status}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {q.questions.length} question(s)
                </p>
              </button>
            ))}
          </div>

          {/* Active editor / preview */}
          <div className="lg:col-span-8">
            {activeQuestionnaire ? (
              <Card className="shadow-subtle">
                <CardHeader className="space-y-3 border-b border-border pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant={mode === 'preview' ? 'default' : 'secondary'}
                        size="sm"
                        onClick={() => setMode('preview')}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <Button
                        type="button"
                        variant={mode === 'edit' ? 'default' : 'secondary'}
                        size="sm"
                        onClick={() => setMode('edit')}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="secondary" size="sm" onClick={handleCopyQuestions}>
                        {copiedKey === 'questions' ? (
                          <Check className="h-3.5 w-3.5 text-confirmed" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Copy questions
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleCreateShareLink(activeQuestionnaire)}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Share link
                      </Button>
                    </div>
                  </div>

                  {shareLink && (
                    <div className="flex items-center gap-2 rounded-sm border border-primary/20 bg-primary-soft/50 p-2 text-xs">
                      <input
                        readOnly
                        value={shareLink}
                        className="flex-1 bg-transparent text-foreground outline-none"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => copyText(shareLink, 'link')}
                      >
                        {copiedKey === 'link' ? 'Copied!' : 'Copy'}
                      </Button>
                    </div>
                  )}
                </CardHeader>

                <CardContent className="pt-5">
                  {mode === 'preview' ? (
                    <QuestionnaireRenderer questions={draftQuestions} previewMode />
                  ) : (
                    <div className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1 sm:col-span-2">
                          <label className="text-xs font-medium text-foreground">Title</label>
                          <Input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-foreground">Status</label>
                          <select
                            value={draftStatus}
                            onChange={(e) => setDraftStatus(e.target.value as 'draft' | 'active' | 'closed')}
                            className="h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
                          >
                            <option value="draft">Draft</option>
                            <option value="active">Active (shareable)</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {draftQuestions.map((q, idx) => (
                          <div key={q.id} className="space-y-2 rounded-md border border-border bg-background p-3">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-muted-foreground">
                                Q{idx + 1} ({q.input_type})
                              </span>
                              <label className="flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={q.validation_rules.required}
                                  onChange={(e) =>
                                    setDraftQuestions((prev) =>
                                      prev.map((item) =>
                                        item.id === q.id
                                          ? {
                                              ...item,
                                              validation_rules: {
                                                ...item.validation_rules,
                                                required: e.target.checked,
                                              },
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                />
                                Required
                              </label>
                            </div>
                            <Input
                              value={q.label}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, label: e.target.value } : item,
                                  ),
                                )
                              }
                            />
                            <Input
                              value={q.description}
                              placeholder="Helper description"
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id
                                      ? { ...item, description: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end border-t border-border pt-4">
                        <Button type="button" disabled={saving} onClick={handleSave}>
                          {saving ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Saving…
                            </>
                          ) : (
                            <>
                              <Save className="h-4 w-4" />
                              Save Questionnaire
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="Select a questionnaire"
                description="Choose a questionnaire on the left to preview, edit, copy questions, or generate an expiring client link."
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
