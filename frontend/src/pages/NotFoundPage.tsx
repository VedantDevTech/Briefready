import { Link } from 'react-router-dom'
import { BrandLogo } from '@/components/BrandLogo'
import { buttonVariants } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Page not found')

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <BrandLogo className="mb-6" />
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        The route you tried to open does not exist in this BriefReady Phase 1 shell.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link to="/" className={buttonVariants({ variant: 'default' })}>
          Return home
        </Link>
        <Link to="/app" className={buttonVariants({ variant: 'secondary' })}>
          Open workspace
        </Link>
      </div>
    </div>
  )
}
