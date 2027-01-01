import { Link, Outlet } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

export function QuestionnaireLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="container flex h-14 items-center justify-between gap-4">
          <Link to="/">
            <BrandLogo />
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Client Clarification Form
          </span>
        </div>
      </header>
      <main className="container flex-1 py-10">
        <div className="mx-auto max-w-2xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
