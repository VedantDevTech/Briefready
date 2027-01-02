import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const signUpSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name').max(100),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

type SignUpValues = z.infer<typeof signUpSchema>

export function SignUpPage() {
  useDocumentTitle('Create account')
  const { user, configured, signUp } = useAuth()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
  })

  if (user) {
    return <Navigate to="/app" replace />
  }

  const onSubmit = async (values: SignUpValues) => {
    setServerError(null)
    const { error, needsEmailConfirmation } = await signUp(
      values.fullName,
      values.email,
      values.password,
    )
    if (error) {
      setServerError(error)
      return
    }
    if (needsEmailConfirmation) {
      navigate('/signin', { replace: true })
      return
    }
    navigate('/app', { replace: true })
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="space-y-2">
        <CardTitle className="text-xl">Create your BriefReady workspace</CardTitle>
        <CardDescription>
          Turn vague client requests into structured, client-approved project briefs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {!configured && (
          <PlaceholderBanner
            phase="Configuration required"
            title="Supabase environment variables missing"
            description="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env to enable real registration."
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
            <label htmlFor="signup-name" className="text-xs font-medium text-foreground">
              Full name
            </label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Alex Morgan"
              disabled={!configured || isSubmitting}
              {...register('fullName')}
            />
            {errors.fullName && (
              <p className="text-xs text-missing-foreground">{errors.fullName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="text-xs font-medium text-foreground">
              Work email
            </label>
            <Input
              id="signup-email"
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
            <label htmlFor="signup-password" className="text-xs font-medium text-foreground">
              Password
            </label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
                className="pr-10"
                disabled={!configured || isSubmitting}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-missing-foreground">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={!configured || isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Creating account…
              </>
            ) : (
              'Create account'
            )}
          </Button>
        </form>

        <div className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Already have an account?{' '}
          <Link to="/signin" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
