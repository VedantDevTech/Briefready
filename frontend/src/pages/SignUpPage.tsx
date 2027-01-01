import { Link } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function SignUpPage() {
  useDocumentTitle('Get started')

  return (
    <Card className="shadow-card">
      <CardHeader className="space-y-2">
        <CardTitle className="text-xl">Create your BriefReady workspace</CardTitle>
        <CardDescription>
          Turn vague client requests into structured, client-approved project briefs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <PlaceholderBanner
          phase="Phase 2"
          title="Registration not connected yet"
          description="Account creation via Supabase Auth will be enabled in Phase 2. You can explore the workspace shell directly below."
        />

        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <div className="space-y-1.5">
            <label htmlFor="signup-name" className="text-xs font-medium text-foreground">
              Full name
            </label>
            <Input id="signup-name" type="text" placeholder="Alex Morgan" disabled />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="text-xs font-medium text-foreground">
              Work email
            </label>
            <Input id="signup-email" type="email" placeholder="you@studio.com" disabled />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="signup-password" className="text-xs font-medium text-foreground">
              Password
            </label>
            <Input id="signup-password" type="password" placeholder="Minimum 8 characters" disabled />
          </div>
          <Button type="button" className="w-full" disabled>
            Create account (Available in Phase 2)
          </Button>
        </form>

        <div className="flex flex-col gap-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
          <p>
            Already have an account?{' '}
            <Link to="/signin" className="font-medium text-primary hover:underline">
              Sign in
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
