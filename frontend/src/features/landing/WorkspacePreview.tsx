import { AlertCircle, CheckCircle2, ClipboardList, FileText, HelpCircle, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/StatusBadge'
import {
  ILLUSTRATIVE_QUESTIONNAIRE,
  ILLUSTRATIVE_REQUIREMENTS,
} from '@/lib/illustrative-data'

function HighlightedClientMessage() {
  return (
    <p className="text-xs leading-relaxed text-foreground">
      &ldquo;Hi! We need a website for our dental clinic{' '}
      <mark className="rounded-sm bg-unclear-bg px-1 py-0.5 text-unclear-foreground ring-1 ring-inset ring-unclear-border">
        by next month
      </mark>
      . Patients should be able to{' '}
      <mark className="rounded-sm bg-confirmed-bg px-1 py-0.5 text-confirmed-foreground ring-1 ring-inset ring-confirmed-border">
        book appointments online
      </mark>{' '}
      and{' '}
      <mark className="rounded-sm bg-confirmed-bg px-1 py-0.5 text-confirmed-foreground ring-1 ring-inset ring-confirmed-border">
        see our services and doctors
      </mark>
      . We want it to look clean and modern,{' '}
      <mark className="rounded-sm bg-unclear-bg px-1 py-0.5 text-unclear-foreground ring-1 ring-inset ring-unclear-border">
        maybe with a WhatsApp button too
      </mark>
      . Budget isn&apos;t fixed yet, just let us know what makes sense. Also we might need reminders
      later.&rdquo;
    </p>
  )
}

export function WorkspacePreview() {
  const confirmedCount = ILLUSTRATIVE_REQUIREMENTS.filter((r) => r.status === 'confirmed').length
  const unclearCount = ILLUSTRATIVE_REQUIREMENTS.filter((r) => r.status === 'unclear').length
  const missingCount = ILLUSTRATIVE_REQUIREMENTS.filter((r) => r.status === 'missing').length

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-elevated">
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Dental Clinic Website — Requirement Review</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="neutral">Illustrative sample</Badge>
          <span className="inline-flex items-center gap-1 rounded-sm border border-border bg-surface px-2 py-0.5 text-xs font-medium text-foreground">
            <ShieldCheck className="h-3 w-3 text-primary" aria-hidden="true" />
            Readiness: 48 / 100
          </span>
        </div>
      </div>

      {/* Main split view */}
      <div className="grid divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Original request + EvidenceTrace + questionnaire preview */}
        <div className="space-y-4 p-5 lg:col-span-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Original Client Message
              </span>
              <span className="text-[11px] text-muted-foreground">EvidenceTrace active</span>
            </div>
            <div className="rounded-md border border-border bg-background p-3.5">
              <HighlightedClientMessage />
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-confirmed" aria-hidden="true" />
                {confirmedCount} Confirmed
              </span>
              <span className="inline-flex items-center gap-1">
                <HelpCircle className="h-3 w-3 text-unclear" aria-hidden="true" />
                {unclearCount} Unclear
              </span>
              <span className="inline-flex items-center gap-1">
                <AlertCircle className="h-3 w-3 text-missing" aria-hidden="true" />
                {missingCount} Missing
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <ClipboardList className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Questionnaire Preview
            </div>
            <ul className="space-y-2">
              {ILLUSTRATIVE_QUESTIONNAIRE.slice(0, 2).map((q) => (
                <li
                  key={q.id}
                  className="rounded-sm border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  <p className="font-medium leading-snug">{q.prompt}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Input: {q.type.replace('_', ' ')} &middot; Priority: {q.priority}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right: Classified requirements */}
        <div className="p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Structured Requirement Breakdown
            </span>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                <span className="block h-full w-[48%] rounded-full bg-primary" />
              </span>
              <span>Clarification needed</span>
            </div>
          </div>

          <ul className="space-y-2.5">
            {ILLUSTRATIVE_REQUIREMENTS.map((req) => (
              <li
                key={req.id}
                className="rounded-md border border-border bg-surface p-3 transition-colors hover:border-border/80 hover:bg-background/60"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={req.status} />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {req.category}
                      </span>
                      {req.toBeConfirmed && (
                        <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          To be confirmed
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-foreground">{req.statement}</p>
                  </div>
                </div>
                {req.evidence.length > 0 ? (
                  <p className="mt-2 border-l-2 border-border pl-2.5 text-[11px] text-muted-foreground">
                    Source: &ldquo;{req.evidence[0].quote}&rdquo;
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] text-missing-foreground">
                    No client evidence found — added to clarification questionnaire.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
