import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  GripVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import type {
  QuestionOption,
  QuestionPriority,
  QuestionnaireInputType,
  QuestionnaireQuestionSchema,
} from '@/types/questionnaire'

const MAX_QUESTIONS = 40

const INPUT_TYPE_OPTIONS: { value: QuestionnaireInputType; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Single selection' },
  { value: 'multi_select', label: 'Multiple selection' },
  { value: 'checkbox', label: 'Checkboxes / Yes-No' },
  { value: 'number', label: 'Number' },
  { value: 'budget', label: 'Budget' },
  { value: 'date', label: 'Date' },
  { value: 'reference_url', label: 'URL / Reference link' },
  { value: 'visual_preference', label: 'Visual preference selector' },
  { value: 'comments', label: 'Additional comments' },
]

const CHOICE_TYPES = new Set<QuestionnaireInputType>([
  'dropdown',
  'radio',
  'multi_select',
  'checkbox',
])

const VISUAL_DEFAULTS: QuestionOption[] = [
  { value: 'minimalist', label: 'Minimalist', description: 'Clean whitespace and restrained accents' },
  { value: 'luxury', label: 'Luxury', description: 'Refined editorial styling' },
  { value: 'corporate', label: 'Corporate', description: 'Structured and trustworthy' },
  { value: 'creative', label: 'Creative', description: 'Bold, expressive compositions' },
  { value: 'dark', label: 'Dark', description: 'High-contrast dark surfaces' },
  { value: 'elegant', label: 'Elegant', description: 'Balanced, timeless polish' },
]

const QUICK_OPTIONS: QuestionOption[] = [
  { value: 'other', label: 'Other' },
  { value: 'not_decided_yet', label: 'Not decided yet' },
  { value: 'need_developer_guidance', label: 'Need developer guidance' },
]

function makeSlug(label: string): string {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || `opt_${Date.now()}`
  )
}

function makeQuestionId(existing: QuestionnaireQuestionSchema[]): string {
  const taken = new Set(existing.map((q) => q.id))
  let idx = existing.length + 1
  while (taken.has(`custom_q${idx}`)) idx += 1
  return `custom_q${idx}`
}

export interface QuestionnaireEditorProps {
  questions: QuestionnaireQuestionSchema[]
  onChange: (next: QuestionnaireQuestionSchema[]) => void
  readOnly?: boolean
}

export function validateQuestionnaireQuestions(questions: QuestionnaireQuestionSchema[]): string | null {
  if (questions.length === 0) return 'Add at least one question before saving or sharing.'
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i]
    if (!q.label || q.label.trim().length < 2) {
      return `Question ${i + 1} needs a clear title (at least 2 characters).`
    }
    if (CHOICE_TYPES.has(q.input_type) && (!q.options || q.options.length === 0)) {
      return `Question ${i + 1} ("${q.label}") needs at least one answer option.`
    }
  }
  return null
}

export function QuestionnaireEditor({
  questions,
  onChange,
  readOnly = false,
}: QuestionnaireEditorProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [newOptionText, setNewOptionText] = useState<Record<string, string>>({})

  const updateQuestion = (id: string, patch: Partial<QuestionnaireQuestionSchema>) => {
    onChange(questions.map((q) => (q.id === id ? { ...q, ...patch } : q)))
  }

  const handleAddQuestion = () => {
    if (questions.length >= MAX_QUESTIONS) return
    const next: QuestionnaireQuestionSchema = {
      id: makeQuestionId(questions),
      label: '',
      description: '',
      input_type: 'text',
      priority: 'medium',
      validation_rules: { required: false },
      options: [],
      conditional_visibility: null,
      allow_custom_input: false,
    }
    onChange([...questions, next])
  }

  const handleDuplicate = (idx: number) => {
    if (questions.length >= MAX_QUESTIONS) return
    const src = questions[idx]
    const copy: QuestionnaireQuestionSchema = {
      ...src,
      id: makeQuestionId(questions),
      label: `${src.label} (Copy)`,
      options: src.options.map((o) => ({ ...o })),
      validation_rules: { ...src.validation_rules },
      conditional_visibility: null,
    }
    const next = [...questions]
    next.splice(idx + 1, 0, copy)
    onChange(next)
  }

  const handleDelete = (id: string) => {
    onChange(
      questions
        .filter((q) => q.id !== id)
        .map((q) =>
          q.conditional_visibility?.depends_on_question_id === id
            ? { ...q, conditional_visibility: null }
            : q,
        ),
    )
  }

  const moveItem = (from: number, to: number) => {
    if (from === to || to < 0 || to >= questions.length) return
    const next = [...questions]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onChange(next)
  }

  const handleTypeChange = (q: QuestionnaireQuestionSchema, nextType: QuestionnaireInputType) => {
    let nextOptions = q.options
    if (nextType === 'visual_preference') {
      nextOptions = VISUAL_DEFAULTS
    } else if (CHOICE_TYPES.has(nextType) && nextOptions.length === 0) {
      nextOptions = [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' },
        { value: 'not_decided_yet', label: 'Not decided yet' },
      ]
    }
    updateQuestion(q.id, { input_type: nextType, options: nextOptions })
  }

  const handleAddOption = (q: QuestionnaireQuestionSchema, opt: QuestionOption) => {
    if (q.options.some((o) => o.value === opt.value || o.label.toLowerCase() === opt.label.toLowerCase())) {
      return
    }
    updateQuestion(q.id, { options: [...q.options, opt] })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {questions.length} / {MAX_QUESTIONS} question(s) &middot; Drag handle or arrows to reorder
        </p>
        {!readOnly && (
          <Button
            type="button"
            size="sm"
            disabled={questions.length >= MAX_QUESTIONS}
            onClick={handleAddQuestion}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Question
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {questions.map((q, idx) => {
          const isChoice = CHOICE_TYPES.has(q.input_type)
          const missingTitle = !q.label || q.label.trim().length < 2
          const missingOptions = isChoice && q.options.length === 0

          return (
            <div
              key={q.id}
              draggable={!readOnly}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null && dragIndex !== idx) moveItem(dragIndex, idx)
                setDragIndex(null)
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`space-y-3 rounded-md border bg-background p-4 transition-colors ${
                dragIndex === idx ? 'border-primary opacity-70' : missingTitle || missingOptions ? 'border-missing-border' : 'border-border'
              }`}
            >
              {/* Top bar: drag handle, index, priority, required, actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {!readOnly && (
                    <span
                      className="cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
                      title="Drag to reorder"
                      aria-hidden="true"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                  )}
                  <Badge variant="neutral">Q{idx + 1}</Badge>
                  {q.id.startsWith('custom_') && <Badge variant="primary">Custom</Badge>}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5 text-foreground">
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={Boolean(q.validation_rules?.required)}
                      onChange={(e) =>
                        updateQuestion(q.id, {
                          validation_rules: {
                            ...q.validation_rules,
                            required: e.target.checked,
                          },
                        })
                      }
                    />
                    Required
                  </label>
                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      <Button type="button" variant="ghost" size="icon" disabled={idx === 0} aria-label="Move up" onClick={() => moveItem(idx, idx - 1)}>
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" disabled={idx === questions.length - 1} aria-label="Move down" onClick={() => moveItem(idx, idx + 1)}>
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" aria-label="Duplicate question" onClick={() => handleDuplicate(idx)}>
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" aria-label="Delete question" onClick={() => handleDelete(q.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-missing" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Label & Description */}
              <div className="space-y-2">
                <Input
                  disabled={readOnly}
                  value={q.label}
                  placeholder="Enter question title..."
                  onChange={(e) => updateQuestion(q.id, { label: e.target.value })}
                />
                {missingTitle && (
                  <p className="text-[11px] text-missing">Question title must be at least 2 characters.</p>
                )}
                <Input
                  disabled={readOnly}
                  value={q.description}
                  placeholder="Optional helper description for the client"
                  onChange={(e) => updateQuestion(q.id, { description: e.target.value })}
                />
              </div>

              {/* Type & Priority row */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Answer type</label>
                  <select
                    disabled={readOnly}
                    value={q.input_type}
                    onChange={(e) => handleTypeChange(q, e.target.value as QuestionnaireInputType)}
                    className="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    {INPUT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">Priority</label>
                  <select
                    disabled={readOnly}
                    value={q.priority === 'critical' ? 'high' : q.priority}
                    onChange={(e) => updateQuestion(q.id, { priority: e.target.value as QuestionPriority })}
                    className="h-9 w-full rounded-sm border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              {/* Options editor for choice types */}
              {isChoice && (
                <div className="space-y-2 rounded-sm border border-border bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Answer Options ({q.options.length})
                    </span>
                    {!readOnly && (
                      <div className="flex flex-wrap gap-1">
                        {QUICK_OPTIONS.map((qo) => (
                          <button
                            key={qo.value}
                            type="button"
                            onClick={() => handleAddOption(q, qo)}
                            className="rounded-sm border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          >
                            + {qo.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {missingOptions && (
                    <p className="text-[11px] text-missing">Add at least one answer option.</p>
                  )}
                  <div className="space-y-1.5">
                    {q.options.map((opt, oIdx) => (
                      <div key={`${opt.value}-${oIdx}`} className="flex items-center gap-2">
                        <Input
                          disabled={readOnly}
                          value={opt.label}
                          className="h-8 text-xs"
                          onChange={(e) => {
                            const nextLabel = e.target.value
                            updateQuestion(q.id, {
                              options: q.options.map((item, i) =>
                                i === oIdx ? { ...item, label: nextLabel, value: makeSlug(nextLabel) } : item,
                              ),
                            })
                          }}
                        />
                        {!readOnly && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            aria-label="Remove option"
                            onClick={() =>
                              updateQuestion(q.id, {
                                options: q.options.filter((_, i) => i !== oIdx),
                              })
                            }
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                  {!readOnly && (
                    <div className="flex gap-2 pt-1">
                      <Input
                        className="h-8 text-xs"
                        placeholder="Add custom option..."
                        value={newOptionText[q.id] ?? ''}
                        onChange={(e) => setNewOptionText((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const raw = (newOptionText[q.id] ?? '').trim()
                          if (!raw) return
                          handleAddOption(q, { value: makeSlug(raw), label: raw })
                          setNewOptionText((prev) => ({ ...prev, [q.id]: '' }))
                        }}
                      >
                        Add
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {!readOnly && questions.length > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={questions.length >= MAX_QUESTIONS}
          onClick={handleAddQuestion}
          className="w-full"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Question
        </Button>
      )}
    </div>
  )
}
