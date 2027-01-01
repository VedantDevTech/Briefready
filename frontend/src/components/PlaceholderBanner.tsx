import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PlaceholderBannerProps {
  phase?: string
  title: string
  description: string
  className?: string
}

export function PlaceholderBanner({
  phase = 'Phase 1 Placeholder',
  title,
  description,
  className,
}: PlaceholderBannerProps) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-3 rounded-md border border-primary/20 bg-primary-soft/60 px-4 py-3 text-sm',
        className,
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-medium text-foreground">
          <span>{title}</span>
          <span className="ml-2 rounded-sm border border-primary/20 bg-surface px-1.5 py-0.5 text-[11px] font-medium text-primary">
            {phase}
          </span>
        </p>
        <p className="text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}
