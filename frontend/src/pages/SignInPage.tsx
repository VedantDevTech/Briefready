import { Link } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function SignInPage() {
  useDocumentTitle('Sign in')

  return (
    <Card className="shadow-card">
      <CardHeader className="space-y-2">
        <CardTitle className="text-xl">Sign in to BriefReady</CardTitle>
        <CardDescription>
          Access your projects, client questionnaires, and public profile.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <PlaceholderBanner
          phase="Phase 2"
          title="Authentication not connected yet"
          description="Supabase Auth will be wired in Phase 2. Form submission is disabled in Phase 1 so no fake login is simulated."
        />

        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <div className="space-y-1.5">
            <label htmlFor="signin-email" className="text-xs font-medium text-foreground">
              Work email
            </label>
            <Input id="signin-email" type="email" placeholder="you@studio.com" disabled />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="signin-password" className="text-xs font-medium text-foreground">
              Password
            </label>
            <Input id="signin-password" type="password" placeholder="••••••••" disabled />
          </div>
          <Button type="button" className="w-full" disabled>
            Sign in (Available in Phase 2)
          </Button>
        </form>

        <div className="flex flex-col gap-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          <p>
            New to BriefReady?{' '}
            <Link to="/signup" className="font-medium text-primary hover:underline">
              Create an account
            </Link>
          </p>
          <Link to="/app" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            Preview workspace shell instead
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
