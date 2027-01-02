/** Lightweight, light-theme skeleton loaders for instant-feeling page transitions. */

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading workspace page">
      {/* Header skeleton */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-md bg-border/80" />
          <div className="h-4 w-72 max-w-full rounded-md bg-border/60" />
        </div>
        <div className="h-9 w-32 rounded-md bg-border/70" />
      </div>

      {/* KPI cards skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border bg-surface p-5 shadow-subtle">
            <div className="h-3 w-24 rounded bg-border/70" />
            <div className="mt-3 h-7 w-16 rounded bg-border/80" />
            <div className="mt-3 h-3 w-32 rounded bg-border/50" />
          </div>
        ))}
      </div>

      {/* Main panel skeleton */}
      <div className="rounded-lg border border-border bg-surface p-6 shadow-subtle space-y-3">
        <div className="h-5 w-48 rounded bg-border/80" />
        <div className="h-4 w-full rounded bg-border/50" />
        <div className="h-4 w-5/6 rounded bg-border/50" />
        <div className="h-4 w-2/3 rounded bg-border/50" />
      </div>
    </div>
  )
}

export function CardsListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="rounded-lg border border-border bg-surface p-5 shadow-subtle">
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-48 rounded bg-border/80" />
            <div className="h-5 w-20 rounded-full bg-border/60" />
          </div>
          <div className="mt-3 h-3 w-3/4 rounded bg-border/50" />
        </div>
      ))}
    </div>
  )
}

export function AuthPageSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface p-6 shadow-card animate-pulse">
        <div className="h-6 w-48 rounded bg-border/80" />
        <div className="h-4 w-64 max-w-full rounded bg-border/50" />
        <div className="space-y-3 pt-2">
          <div className="h-10 w-full rounded-sm bg-border/60" />
          <div className="h-10 w-full rounded-sm bg-border/60" />
          <div className="h-10 w-full rounded-sm bg-primary/20" />
        </div>
      </div>
    </div>
  )
}
