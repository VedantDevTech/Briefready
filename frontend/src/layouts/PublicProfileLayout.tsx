import { Link, Outlet } from 'react-router-dom'
import { BrandLogo } from '@/components/BrandLogo'

export function PublicProfileLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="container flex h-14 items-center justify-between">
          <Link to="/" aria-label="Powered by BriefReady">
            <BrandLogo />
          </Link>
          <span className="text-xs font-medium text-muted-foreground">
            Public Developer Profile
          </span>
        </div>
      </header>
      <main className="container flex-1 py-10">
        <div className="mx-auto max-w-3xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
