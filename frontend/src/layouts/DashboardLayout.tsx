import { Suspense, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { DashboardSkeleton } from '@/components/PageSkeletons'
import { RouteErrorBoundary } from '@/components/RouteErrorBoundary'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { WORKSPACE_NAV_ITEMS } from '@/lib/navigation'
import { cn } from '@/lib/utils'

export interface WorkspaceNavEntry {
  key: string
  label: string
  icon: LucideIcon
  to?: string
  active?: boolean
  badge?: string | number
  accountOnly?: boolean
  onSelect?: () => void
}

interface WorkspaceShellProps {
  children: ReactNode
  navItems: WorkspaceNavEntry[]
  headerLabel?: string
  guestMode?: boolean
  unreadNotifications?: number
  onNotificationClick?: () => void
  headerActions?: ReactNode
}

export function WorkspaceShell({
  children,
  navItems,
  headerLabel = 'Developer Workspace',
  guestMode = false,
  headerActions,
}: WorkspaceShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/signin', { replace: true })
  }

  const renderNavLinks = (isCollapsed: boolean, closeOnClick = false) => (
    <nav className="flex-1 space-y-1 px-2.5 py-4" aria-label="Workspace navigation">
      {navItems.map(({ key, label, to, icon: Icon, active, badge, accountOnly, onSelect }) => {
        const content = (
          <>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCollapsed && (
              <>
                <span className="flex-1 truncate text-left">{label}</span>
                {accountOnly ? (
                  <Lock className="h-3 w-3 shrink-0 text-muted-foreground/70" aria-label="Account required" />
                ) : badge !== undefined && badge !== 0 ? (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                    {badge}
                  </span>
                ) : null}
              </>
            )}
          </>
        )

        const baseClass = (isActive: boolean) =>
          cn(
            'flex w-full items-center gap-3 rounded-sm px-2.5 py-2 text-sm font-medium transition-colors',
            isActive
              ? 'bg-primary-soft text-primary'
              : accountOnly
                ? 'text-muted-foreground/80 hover:bg-muted hover:text-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            isCollapsed && 'justify-center px-2',
          )

        if (to && !onSelect) {
          return (
            <NavLink
              key={key}
              to={to}
              end={to === '/app'}
              title={isCollapsed ? label : undefined}
              onClick={closeOnClick ? () => setMobileOpen(false) : undefined}
              className={({ isActive }) => baseClass(isActive)}
            >
              {content}
            </NavLink>
          )
        }

        return (
          <button
            key={key}
            type="button"
            title={isCollapsed ? label : accountOnly ? `${label} (Create account required)` : undefined}
            onClick={() => {
              onSelect?.()
              if (closeOnClick) setMobileOpen(false)
            }}
            className={baseClass(Boolean(active))}
          >
            {content}
          </button>
        )
      })}
    </nav>
  )

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[68px]' : 'w-60',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-border px-4',
            collapsed ? 'justify-center px-2' : 'justify-between',
          )}
        >
          <Link to="/" aria-label="BriefReady home">
            <BrandLogo compact={collapsed} />
          </Link>
        </div>

        {renderNavLinks(collapsed)}

        {guestMode && !collapsed && (
          <div className="mx-2.5 mb-2 rounded-md border border-primary/20 bg-primary-soft/50 p-3 text-xs">
            <p className="font-semibold text-foreground">Guest Mode</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Temporary session. Create a free account for permanent projects, public profiles, and email alerts.
            </p>
            <Link
              to="/signup"
              className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'mt-2.5 w-full text-xs')}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Account
            </Link>
          </div>
        )}

        <div className="border-t border-border p-2.5">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className={cn(
              'flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
              collapsed && 'justify-center px-2',
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-foreground/30"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-border bg-surface shadow-elevated">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Link to="/" onClick={() => setMobileOpen(false)}>
                <BrandLogo />
              </Link>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close workspace navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false, true)}
            {guestMode && (
              <div className="m-2.5 rounded-md border border-primary/20 bg-primary-soft/50 p-3">
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'w-full text-xs')}
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Account
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-border text-foreground hover:bg-muted lg:hidden"
              aria-label="Open workspace navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-sm font-medium text-muted-foreground">{headerLabel}</span>
            {guestMode && (
              <Badge variant="primary" className="shrink-0">
                Guest Mode
              </Badge>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {headerActions}
            {guestMode ? (
              <>
                <Link
                  to="/signin"
                  className="hidden rounded-sm border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className={buttonVariants({ variant: 'default', size: 'sm' })}
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Create Account</span>
                  <span className="sm:hidden">Sign up</span>
                </Link>
              </>
            ) : (
              <>
                {user?.email && (
                  <span className="hidden max-w-[200px] truncate text-xs text-muted-foreground sm:inline">
                    {user.email}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <RouteErrorBoundary>
              <Suspense fallback={<DashboardSkeleton />}>{children}</Suspense>
            </RouteErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  )
}

export function DashboardLayout() {
  const navItems: WorkspaceNavEntry[] = WORKSPACE_NAV_ITEMS.map((item) => ({
    key: item.to,
    label: item.label,
    to: item.to,
    icon: item.icon,
  }))
  return (
    <WorkspaceShell navItems={navItems}>
      <Outlet />
    </WorkspaceShell>
  )
}
