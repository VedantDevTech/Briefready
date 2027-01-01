import { cn } from '@/lib/utils'

interface BrandLogoProps {
  className?: string
  compact?: boolean
}

export function BrandLogo({ className, compact = false }: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary text-white shadow-subtle"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
          <path
            d="M6.5 6.5H13.5C15.433 6.5 17 7.619 17 9C17 10.381 15.433 11.5 13.5 11.5H6.5V6.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 11.5H14.5C16.433 11.5 18 12.843 18 14.5C18 16.157 16.433 17.5 14.5 17.5H6.5V11.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-foreground">
          BriefReady
        </span>
      )}
    </span>
  )
}
