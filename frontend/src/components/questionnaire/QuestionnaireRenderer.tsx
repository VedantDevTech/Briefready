import { useMemo, useState } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { VisualPreferenceSelector } from '@/components/questionnaire/VisualPreferenceSelector'
import type {
  QuestionnaireQuestionSchema,
  VisualPreferenceAnswer,
} from '@/types/questionnaire'

function isEmptyAnswer(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') {
    const vp = value as Partial<VisualPreferenceAnswer>
    if ('selected_styles' in vp || 'custom_suggestion' in vp || 'reference_urls' in vp) {
      return (
        (vp.selected_styles?.length ?? 0) === 0 &&
        !(vp.custom_suggestion?.trim()) &&
        (vp.reference_urls?.length ?? 0) === 0
      )
    }
    return Object.keys(value as object).length === 0
  }
  return false
}

function isQuestionVisible(
  question: QuestionnaireQuestionSchema,
  answers: Record<string, unknown>,
): boolean {
  const rule = question.conditional_visibility
  if (!rule) return true
  const target = answers[rule.depends_on_question_id]
  switch (rule.operator) {
    case 'not_empty':
      return !isEmptyAnswer(target)
    case 'equals':
      return target === rule.value
    case 'not_equals':
      return target !== rule.value
    case 'includes':
      return Array.isArray(target) ? target.includes(rule.value) : String(target ?? '').includes(String(rule.value ?? ''))
    default:
      return true
  }
}

function formatAnswerPreview(value: unknown): string {
  if (isEmptyAnswer(value)) return 'Not provided (To be confirmed)'
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') {
    const vp = value as Partial<VisualPreferenceAnswer>
    const parts: string[] = []
    if (vp.selected_styles?.length) parts.push(`Styles: ${vp.selected_styles.join(', ')}`)
    if (vp.custom_suggestion?.trim()) parts.push(`Notes: ${vp.custom_suggestion.trim()}`)
    if (vp.reference_urls?.length) parts.push(`Refs: ${vp.reference_urls.join(', ')}`)
    return parts.join(' | ') || 'Not provided (To be confirmed)'
  }
  return String(value)
}

interface QuestionnaireRendererProps {
  questions: QuestionnaireQuestionSchema[]
  previewMode?: boolean
  submitting?: boolean
  onSubmit?: (payload: {
    respondent_name: string
    respondent_email: string
    answers: Record<string, unknown>
    skipped_question_ids: string[]
    unanswered_question_ids: string[]
  }) => Promise<void> | void
}

export function QuestionnaireRenderer({
  questions,
  previewMode = false,
  submitting = false,
  onSubmit,
}: QuestionnaireRendererProps) {
  const [answers, setAnswers] = useState<Record<string, unknown>>({})
  const [respondentName, setRespondentName] = useState('')
  const [respondentEmail, setRespondentEmail] = useState('')
  const [step, setStep] = useState<'form' | 'review'>('form')
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})

  const visibleQuestions = useMemo(
    () => questions.filter((q) => isQuestionVisible(q, answers)),
    [questions, answers],
  )
  const skippedQuestionIds = useMemo(
    () => questions.filter((q) => !isQuestionVisible(q, answers)).map((q) => q.id),
    [questions, answers],
  )
  const unansweredVisibleIds = useMemo(
    () => visibleQuestions.filter((q) => isEmptyAnswer(answers[q.id])).map((q) => q.id),
    [visibleQuestions, answers],
  )

  const answeredCount = visibleQuestions.length - unansweredVisibleIds.length
  const progressPercent =
    visibleQuestions.length > 0 ? Math.round((answeredCount / visibleQuestions.length) * 100) : 0

  const setField = (id: string, value: unknown) => {
    setAnswers((prev) => ({ ...prev, [id]: value }))
    setValidationErrors((prev) => {
      if (!prev[id]) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const validateBeforeReview = (): boolean => {
    const errs: Record<string, string> = {}
    for (const q of visibleQuestions) {
      const val = answers[q.id]
      if (q.validation_rules.required && isEmptyAnswer(val)) {
        errs[q.id] = 'This question is required.'
        continue
      }
      if (typeof val === 'string' && val.trim()) {
        if (q.validation_rules.min_length && val.trim().length < q.validation_rules.min_length) {
          errs[q.id] = `Enter at least ${q.validation_rules.min_length} characters.`
        }
        if (q.validation_rules.max_length && val.trim().length > q.validation_rules.max_length) {
          errs[q.id] = `Enter at most ${q.validation_rules.max_length} characters.`
        }
      }
    }
    setValidationErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleContinueToReview = () => {
    if (!validateBeforeReview()) return
    setStep('review')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleFinalSubmit = async () => {
    if (previewMode || !onSubmit) return
    await onSubmit({
      respondent_name: respondentName,
      respondent_email: respondentEmail,
      answers,
      skipped_question_ids: skippedQuestionIds,
      unanswered_question_ids: unansweredVisibleIds,
    })
  }

  const renderControl = (q: QuestionnaireQuestionSchema) => {
    const val = answers[q.id]
    switch (q.input_type) {
      case 'text':
      case 'budget':
      case 'reference_url':
        return (
          <Input
            type={q.input_type === 'reference_url' ? 'url' : 'text'}
            value={typeof val === 'string' ? val : ''}
            placeholder={
              q.input_type === 'budget'
                ? 'e.g. $5,000 – $8,000 USD'
                : q.input_type === 'reference_url'
                  ? 'https://example.com'
                  : 'Enter your answer'
            }
            onChange={(e) => setField(q.id, e.target.value)}
          />
        )
      case 'number':
        return (
          <Input
            type="number"
            value={val === undefined || val === null ? '' : String(val)}
            onChange={(e) => setField(q.id, e.target.value === '' ? '' : Number(e.target.value))}
          />
        )
      case 'date':
        return (
          <Input
            type="date"
            value={typeof val === 'string' ? val : ''}
            onChange={(e) => setField(q.id, e.target.value)}
          />
        )
      case 'color':
        return (
          <div className="flex items-center gap-3">
            <input
              type="color"
              aria-label={q.label}
              value={typeof val === 'string' && val ? val : '#4F46E5'}
              onChange={(e) => setField(q.id, e.target.value)}
              className="h-10 w-14 cursor-pointer rounded-sm border border-border bg-surface p-1"
            />
            <Input
              className="max-w-[160px]"
              value={typeof val === 'string' ? val : '#4F46E5'}
              onChange={(e) => setField(q.id, e.target.value)}
            />
          </div>
        )
      case 'textarea':
      case 'comments':
        return (
          <Textarea
            value={typeof val === 'string' ? val : ''}
            placeholder={
              q.input_type === 'comments'
                ? 'Any additional context, constraints, or questions...'
                : 'Share details here...'
            }
            onChange={(e) => setField(q.id, e.target.value)}
          />
        )
      case 'dropdown':
        return (
          <select
            value={typeof val === 'string' ? val : ''}
            onChange={(e) => setField(q.id, e.target.value)}
            className="flex h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <option value="">Select an option…</option>
            {q.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )
      case 'radio':
        return (
          <div className="space-y-2">
            {q.options.map((opt) => (
              <label
                key={opt.value}
                className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-border bg-background p-3 text-sm hover:border-primary/40"
              >
                <input
                  type="radio"
                  name={q.id}
                  checked={val === opt.value}
                  onChange={() => setField(q.id, opt.value)}
                  className="mt-0.5 h-4 w-4 text-primary"
                />
                <span>
                  <span className="font-medium text-foreground">{opt.label}</span>
                  {opt.description && (
                    <span className="block text-xs text-muted-foreground">{opt.description}</span>
                  )}
                </span>
              </label>
            ))}
          </div>
        )
      case 'multi_select': {
        const selected = Array.isArray(val) ? (val as string[]) : []
        return (
          <div className="space-y-2">
            {q.options.map((opt) => {
              const checked = selected.includes(opt.value)
              return (
                <label
                  key={opt.value}
                  className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-border bg-background p-3 text-sm hover:border-primary/40"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setField(
                        q.id,
                        checked ? selected.filter((v) => v !== opt.value) : [...selected, opt.value],
                      )
                    }
                    className="mt-0.5 h-4 w-4 rounded border-border text-primary"
                  />
                  <span>
                    <span className="font-medium text-foreground">{opt.label}</span>
                    {opt.description && (
                      <span className="block text-xs text-muted-foreground">{opt.description}</span>
                    )}
                  </span>
                </label>
              )
            })}
          </div>
        )
      }
      case 'checkbox':
        return (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-border bg-background p-3 text-sm">
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) => setField(q.id, e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary"
            />
            <span className="text-foreground">Yes, confirmed</span>
          </label>
        )
      case 'visual_preference':
        return (
          <VisualPreferenceSelector
            value={val as VisualPreferenceAnswer | undefined}
            onChange={(next) => setField(q.id, next)}
          />
        )
      default:
        return (
          <Input
            value={typeof val === 'string' ? val : ''}
            onChange={(e) => setField(q.id, e.target.value)}
          />
        )
    }
  }

  if (step === 'review') {
    return (
      <div className="space-y-6">
        <div className="rounded-md border border-primary/20 bg-primary-soft/50 p-4 text-sm">
          <p className="font-semibold text-foreground">Review your answers before submitting</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Unanswered fields will remain marked as <strong>To be confirmed</strong> and will never
            be assumed as confirmed requirements.
          </p>
        </div>

        <ul className="space-y-3">
          {visibleQuestions.map((q) => {
            const empty = isEmptyAnswer(answers[q.id])
            return (
              <li key={q.id} className="rounded-md border border-border bg-background p-3.5 text-sm">
                <p className="text-xs font-medium text-muted-foreground">{q.label}</p>
                <p className={empty ? 'mt-1 text-xs italic text-unclear-foreground' : 'mt-1 font-medium text-foreground'}>
                  {formatAnswerPreview(answers[q.id])}
                </p>
              </li>
            )
          })}
        </ul>

        {skippedQuestionIds.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {skippedQuestionIds.length} conditional question(s) were automatically skipped based on
            your answers.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={() => setStep('form')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to edit
          </Button>
          {previewMode ? (
            <Badge variant="neutral">Preview mode — submission disabled</Badge>
          ) : (
            <Button type="button" disabled={submitting} onClick={handleFinalSubmit}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Submitting…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Submit Responses
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Progress indicator */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {answeredCount} of {visibleQuestions.length} visible questions answered
          </span>
          <span className="tabular-nums font-medium text-foreground">{progressPercent}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {!previewMode && (
        <div className="grid gap-4 rounded-md border border-border bg-background p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="resp-name" className="text-xs font-medium text-foreground">
              Your name
            </label>
            <Input
              id="resp-name"
              placeholder="Jordan Lee"
              value={respondentName}
              onChange={(e) => setRespondentName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="resp-email" className="text-xs font-medium text-foreground">
              Your email (optional)
            </label>
            <Input
              id="resp-email"
              type="email"
              placeholder="jordan@company.com"
              value={respondentEmail}
              onChange={(e) => setRespondentEmail(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Dynamic question list */}
      <div className="space-y-5">
        {visibleQuestions.map((q, index) => (
          <div
            key={q.id}
            className="space-y-2.5 rounded-md border border-border bg-surface p-4 shadow-subtle"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-foreground">
                  {index + 1}. {q.label}
                  {q.validation_rules.required && <span className="ml-1 text-missing">*</span>}
                </p>
                {q.description && <p className="text-xs text-muted-foreground">{q.description}</p>}
              </div>
              <Badge variant={q.priority === 'critical' ? 'missing' : q.priority === 'high' ? 'unclear' : 'neutral'}>
                {q.priority}
              </Badge>
            </div>

            {renderControl(q)}

            {validationErrors[q.id] && (
              <p className="flex items-center gap-1 text-xs text-missing-foreground">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {validationErrors[q.id]}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end border-t border-border pt-4">
        <Button type="button" onClick={handleContinueToReview}>
          Review before submitting
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
