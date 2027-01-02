import { useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { label: 'Features', href: '/#features' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'For freelancers', href: '/#public-profile' },
  { label: 'Live Demo', href: '/demo' },
]

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link to="/" className="shrink-0" aria-label="BriefReady home">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/signin"
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'text-sm')}
            >
              Sign in
            </Link>
            <Link to="/signup" className={buttonVariants({ variant: 'default', size: 'sm' })}>
              Get Started
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border text-foreground hover:bg-muted md:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-border bg-surface px-6 py-4 md:hidden">
            <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-sm py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </a>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
                <Link
                  to="/signin"
                  className={buttonVariants({ variant: 'secondary' })}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className={buttonVariants({ variant: 'default' })}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Get Started
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="container py-12">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <BrandLogo />
              <p className="max-w-xs text-sm text-muted-foreground">
                Evidence-backed requirement engineering and project scope finalisation for
                freelancers and small development teams.
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-foreground">Product</p>
              <ul className="space-y-2 text-muted-foreground">
                <li>
                  <a href="/#features" className="hover:text-foreground">
                    Features
                  </a>
                </li>
                <li>
                  <a href="/#how-it-works" className="hover:text-foreground">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="/#public-profile" className="hover:text-foreground">
                    Public developer profiles
                  </a>
                </li>
                <li>
                  <Link to="/app" className="hover:text-foreground">
                    Developer workspace
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-foreground">Client Views</p>
              <ul className="space-y-2 text-muted-foreground">
                <li>
                  <Link to="/p/alex-dev" className="hover:text-foreground">
                    Public profile route
                  </Link>
                </li>
                <li>
                  <Link to="/q/sample-questionnaire" className="hover:text-foreground">
                    Sample questionnaire
                  </Link>
                </li>
                <li>
                  <Link to="/brief/sample-brief" className="hover:text-foreground">
                    Sample brief review
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-foreground">Account</p>
              <ul className="space-y-2 text-muted-foreground">
                <li>
                  <Link to="/signin" className="hover:text-foreground">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/signup" className="hover:text-foreground">
                    Get started
                  </Link>
                </li>
                <li>
                  <Link to="/app/new-analysis" className="hover:text-foreground">
                    New analysis
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <p>&copy; {new Date().getFullYear()} BriefReady. Evidence-backed client intake &amp; requirement clarity.</p>
            <p>Sample analysis data shown on this page is illustrative.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
