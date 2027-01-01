import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getMyProfile, updateMyProfile } from '@/services/profiles'

const profileSchema = z.object({
  handle: z
    .string()
    .min(3, 'Handle must be at least 3 characters')
    .max(50)
    .regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/, 'Use lowercase letters, numbers, and hyphens only'),
  display_name: z.string().min(1, 'Display name is required').max(120),
  headline: z.string().max(160).default(''),
  bio: z.string().max(1500).default(''),
  specialties_csv: z.string().max(300).default(''),
  is_public: z.boolean().default(false),
})

type ProfileFormValues = z.infer<typeof profileSchema>

export function PublicProfileSettingsPage() {
  useDocumentTitle('My Public Profile')
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      handle: '',
      display_name: '',
      headline: '',
      bio: '',
      specialties_csv: '',
      is_public: false,
    },
  })

  const currentHandle = watch('handle')
  const isPublic = watch('is_public')

  useEffect(() => {
    if (!user) return
    let active = true
    setLoading(true)
    getMyProfile(user.id)
      .then((profile) => {
        if (!active || !profile) return
        reset({
          handle: profile.handle,
          display_name: profile.display_name,
          headline: profile.headline,
          bio: profile.bio,
          specialties_csv: profile.specialties.join(', '),
          is_public: profile.is_public,
        })
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user, reset])

  const onSubmit = async (values: ProfileFormValues) => {
    if (!user) return
    setError(null)
    setSavedMessage(null)
    const specialties = values.specialties_csv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    try {
      await updateMyProfile(user.id, {
        handle: values.handle,
        display_name: values.display_name,
        headline: values.headline,
        bio: values.bio,
        specialties,
        is_public: values.is_public,
      })
      setSavedMessage('Profile saved successfully.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Public Profile"
        description="Configure the permanent BriefReady link you share on portfolios, social media, and freelancing platforms."
        actions={
          currentHandle && isPublic ? (
            <Link
              to={`/u/${currentHandle}`}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              View public profile
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : undefined
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {savedMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-md border border-confirmed-border bg-confirmed-bg px-4 py-3 text-sm text-confirmed-foreground"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{savedMessage}</span>
        </div>
      )}

      <Card className="shadow-subtle">
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>
            When published, only non-sensitive fields are visible at <code>/u/{currentHandle || 'your-handle'}</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              Loading profile…
            </div>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="profile-handle" className="text-xs font-medium text-foreground">
                    Public handle
                  </label>
                  <Input id="profile-handle" placeholder="alex-dev" {...register('handle')} />
                  {errors.handle && (
                    <p className="text-xs text-missing-foreground">{errors.handle.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="profile-name" className="text-xs font-medium text-foreground">
                    Display name
                  </label>
                  <Input id="profile-name" placeholder="Alex Morgan" {...register('display_name')} />
                  {errors.display_name && (
                    <p className="text-xs text-missing-foreground">{errors.display_name.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-headline" className="text-xs font-medium text-foreground">
                  Headline
                </label>
                <Input
                  id="profile-headline"
                  placeholder="Full-Stack Web & SaaS Developer"
                  {...register('headline')}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-bio" className="text-xs font-medium text-foreground">
                  Short introduction
                </label>
                <Textarea
                  id="profile-bio"
                  placeholder="Explain what clients should share when submitting a project request..."
                  {...register('bio')}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-specialties" className="text-xs font-medium text-foreground">
                  Specialties (comma-separated)
                </label>
                <Input
                  id="profile-specialties"
                  placeholder="Web apps, Client portals, MVP builds"
                  {...register('specialties_csv')}
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary/40"
                  {...register('is_public')}
                />
                <span>Make this profile publicly accessible</span>
              </label>

              <div className="flex justify-end border-t border-border pt-4">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    'Save changes'
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
