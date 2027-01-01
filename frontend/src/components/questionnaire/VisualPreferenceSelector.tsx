import { Check, Link2, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { VisualPreferenceAnswer } from '@/types/questionnaire'

interface StyleCardMeta {
  value: string
  label: string
  description: string
  swatchBg: string
  swatchAccent: string
}

const STYLE_CARDS: StyleCardMeta[] = [
  {
    value: 'minimalist',
    label: 'Minimalist',
    description: 'Generous whitespace, crisp typography, calm layout.',
    swatchBg: 'bg-white border-slate-200',
    swatchAccent: 'bg-slate-900',
  },
  {
    value: 'luxury',
    label: 'Luxury',
    description: 'Editorial spacing, refined contrast, understated accents.',
    swatchBg: 'bg-stone-950 border-stone-700',
    swatchAccent: 'bg-amber-300',
  },
  {
    value: 'corporate',
    label: 'Corporate',
    description: 'Structured grids, clear hierarchy, high trust.',
    swatchBg: 'bg-slate-50 border-blue-200',
    swatchAccent: 'bg-blue-700',
  },
  {
    value: 'creative',
    label: 'Creative',
    description: 'Expressive layouts, bold color pairings, distinctive feel.',
    swatchBg: 'bg-indigo-50 border-indigo-200',
    swatchAccent: 'bg-indigo-600',
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Deep surfaces, crisp light text, focused highlights.',
    swatchBg: 'bg-slate-900 border-slate-700',
    swatchAccent: 'bg-emerald-400',
  },
  {
    value: 'elegant',
    label: 'Elegant',
    description: 'Balanced proportions, subtle borders, timeless polish.',
    swatchBg: 'bg-neutral-50 border-neutral-300',
    swatchAccent: 'bg-neutral-700',
  },
]

interface VisualPreferenceSelectorProps {
  value: VisualPreferenceAnswer | undefined
  onChange: (next: VisualPreferenceAnswer) => void
  disabled?: boolean
}

export function VisualPreferenceSelector({
  value,
  onChange,
  disabled = false,
}: VisualPreferenceSelectorProps) {
  const current: VisualPreferenceAnswer = value ?? {
    selected_styles: [],
    custom_suggestion: '',
    reference_urls: [],
  }
  const [urlDraft, setUrlDraft] = useState('')

  const toggleStyle = (styleValue: string) => {
    if (disabled) return
    const exists = current.selected_styles.includes(styleValue)
    const nextStyles = exists
      ? current.selected_styles.filter((s) => s !== styleValue)
      : [...current.selected_styles, styleValue]
    onChange({ ...current, selected_styles: nextStyles })
  }

  const addUrl = () => {
    const trimmed = urlDraft.trim()
    if (!trimmed || disabled) return
    onChange({
      ...current,
      reference_urls: [...current.reference_urls, trimmed],
    })
    setUrlDraft('')
  }

  const removeUrl = (index: number) => {
    if (disabled) return
    onChange({
      ...current,
      reference_urls: current.reference_urls.filter((_, i) => i !== index),
    })
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STYLE_CARDS.map((card) => {
          const selected = current.selected_styles.includes(card.value)
          return (
            <button
              key={card.value}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => toggleStyle(card.value)}
              className={cn(
                'flex flex-col rounded-md border p-3 text-left transition-all',
                selected
                  ? 'border-primary bg-primary-soft/40 ring-1 ring-primary'
                  : 'border-border bg-surface hover:border-primary/40',
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              <div className={cn('mb-2.5 flex h-14 items-end gap-1.5 rounded-sm border p-2', card.swatchBg)}>
                <span className={cn('h-2.5 w-8 rounded-sm', card.swatchAccent)} />
                <span className="h-2.5 flex-1 rounded-sm bg-current opacity-15" />
                {selected && (
                  <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold text-foreground">{card.label}</span>
              <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {card.description}
              </span>
            </button>
          )
        })}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">
          Custom style notes (optional)
        </label>
        <Input
          disabled={disabled}
          value={current.custom_suggestion}
          placeholder="e.g. Clean like Stripe, warm muted greens, avoid heavy gradients"
          onChange={(e) => onChange({ ...current, custom_suggestion: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-foreground">
          Reference website links (optional)
        </label>
        <div className="flex gap-2">
          <Input
            type="url"
            disabled={disabled}
            value={urlDraft}
            placeholder="https://example.com"
            onChange={(e) => setUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addUrl()
              }
            }}
          />
          <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={addUrl}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </Button>
        </div>
        {current.reference_urls.length > 0 && (
          <ul className="space-y-1.5">
            {current.reference_urls.map((url, idx) => (
              <li
                key={`${url}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background px-2.5 py-1.5 text-xs"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-foreground">
                  <Link2 className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">{url}</span>
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeUrl(idx)}
                  aria-label="Remove reference URL"
                  className="text-muted-foreground hover:text-missing"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
