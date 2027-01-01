import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const signInSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type SignInValues = z.infer<typeof signInSchema>

export function SignInPage() {
  useDocumentTitle('Sign in')
  const { user, configured, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<string | null>(null)

  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/app'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
  })

  if (user) {
    return <Navigate to={from} replace />
  }

  const onSubmit = async (values: SignInValues) => {
    setServerError(null)
    const { error } = await signIn(values.email, values.password)
    if (error) {
      setServerError(error)
      return
    }
    navigate(from, { replace: true })
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="space-y-2">
        <CardTitle className="text-xl">Sign in to BriefReady</CardTitle>
        <CardDescription>
          Access your projects, client questionnaires, and public profile.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {!configured && (
          <PlaceholderBanner
            phase="Configuration required"
            title="Supabase environment variables missing"
            description="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env to enable real authentication."
          />
        )}

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-sm border border-missing-border bg-missing-bg px-3 py-2.5 text-xs text-missing-foreground"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-1.5">
            <label htmlFor="signin-email" className="text-xs font-medium text-foreground">
              Work email
            </label>
            <Input
              id="signin-email"
              type="email"
              autoComplete="email"
              placeholder="you@studio.com"
              disabled={!configured || isSubmitting}
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-missing-foreground">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signin-password" className="text-xs font-medium text-foreground">
              Password
            </label>
            <Input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              disabled={!configured || isSubmitting}
              {...register('password')}
            />
            {errors.password && (
              <p className="text-xs text-missing-foreground">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={!configured || isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </Button>
        </form>

        <div className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          New to BriefReady?{' '}
          <Link to="/signup" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
