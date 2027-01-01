import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { getPublicAppOrigin } from '@/lib/urls'
import {
  getMyProfile,
  updateMyProfile,
  type ContactMethod,
  type SocialLink,
} from '@/services/profiles'

const profileSchema = z.object({
  handle: z
    .string()
    .min(3, 'Slug must be at least 3 characters')
    .max(50)
    .regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/, 'Use lowercase letters, numbers, and hyphens only'),
  display_name: z.string().min(1, 'Name is required').max(120),
  headline: z.string().max(160).default(''),
  bio: z.string().max(1500).default(''),
  avatar_url: z.string().url('Must be a valid http(s) URL').or(z.literal('')).default(''),
  portfolio_url: z.string().url('Must be a valid http(s) URL').or(z.literal('')).default(''),
  skills_csv: z.string().max(400).default(''),
  services_csv: z.string().max(400).default(''),
  is_public: z.boolean().default(false),
})

type ProfileFormValues = z.infer<typeof profileSchema>

export function PublicProfileSettingsPage() {
  useDocumentTitle('My Public Profile')
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([])
  const [contactMethods, setContactMethods] = useState<ContactMethod[]>([])
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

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
      avatar_url: '',
      portfolio_url: '',
      skills_csv: '',
      services_csv: '',
      is_public: false,
    },
  })

  const currentHandle = watch('handle')
  const isPublic = watch('is_public')
  const publicUrl = currentHandle ? `${getPublicAppOrigin()}/p/${currentHandle}` : ''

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
          avatar_url: profile.avatar_url ?? '',
          portfolio_url: profile.portfolio_url ?? '',
          skills_csv: (profile.specialties ?? []).join(', '),
          services_csv: (profile.services ?? []).join(', '),
          is_public: profile.is_public,
        })
        setSocialLinks(profile.social_links ?? [])
        setContactMethods(profile.contact_methods ?? [])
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
    const parseCsv = (csv: string) => csv.split(',').map((s) => s.trim()).filter(Boolean)
    try {
      await updateMyProfile(user.id, {
        handle: values.handle,
        display_name: values.display_name,
        headline: values.headline,
        bio: values.bio,
        avatar_url: values.avatar_url,
        portfolio_url: values.portfolio_url,
        specialties: parseCsv(values.skills_csv),
        services: parseCsv(values.services_csv),
        social_links: socialLinks.filter((l) => l.label.trim() && l.url.trim()),
        contact_methods: contactMethods.filter((c) => c.label.trim() && c.value.trim()),
        is_public: values.is_public,
      })
      setSavedMessage('Public profile saved successfully.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.')
    }
  }

  const copySnippet = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Public Profile"
        description="Configure your permanent /p/:username intake page for portfolios, social media, freelancing profiles, and email signatures."
        actions={
          currentHandle && isPublic ? (
            <Link
              to={`/p/${currentHandle}`}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              Open public portal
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

      {/* Share & Copy Link */}
      {publicUrl && (
        <Card className="shadow-subtle">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Share Your Permanent Link</CardTitle>
            <CardDescription className="text-xs">
              {isPublic
                ? 'Your profile is live. Share it across your portfolio, social bios, and email signature.'
                : 'Enable "Make this profile publicly accessible" below to make this link visible to clients.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 rounded-sm border border-border bg-background p-2">
              <code className="flex-1 truncate px-2 text-xs text-foreground">{publicUrl}</code>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => copySnippet(publicUrl, 'url')}
              >
                {copiedKey === 'url' ? <Check className="h-3.5 w-3.5 text-confirmed" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'url' ? 'Copied' : 'Copy link'}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  copySnippet(
                    `Start a project with me: ${publicUrl}`,
                    'social',
                  )
                }
              >
                {copiedKey === 'social' ? 'Copied social text!' : 'Copy social bio snippet'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  copySnippet(
                    `Submit project requirements: ${publicUrl}`,
                    'signature',
                  )
                }
              >
                {copiedKey === 'signature' ? 'Copied signature!' : 'Copy email signature'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-subtle">
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>
            Customize what prospective clients see on your BriefReady intake page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              Loading profile…
            </div>
          ) : (
            <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Unique profile slug</label>
                  <Input placeholder="alex-dev" {...register('handle')} />
                  {errors.handle && <p className="text-xs text-missing-foreground">{errors.handle.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Full name</label>
                  <Input placeholder="Alex Morgan" {...register('display_name')} />
                  {errors.display_name && <p className="text-xs text-missing-foreground">{errors.display_name.message}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Professional title</label>
                  <Input placeholder="Full-Stack Web & SaaS Developer" {...register('headline')} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Profile image URL</label>
                  <Input placeholder="https://..." {...register('avatar_url')} />
                  {errors.avatar_url && <p className="text-xs text-missing-foreground">{errors.avatar_url.message}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Bio</label>
                <Textarea placeholder="Tell prospective clients what you build and how to prepare..." {...register('bio')} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Skills (comma-separated)</label>
                  <Input placeholder="React, TypeScript, FastAPI, PostgreSQL" {...register('skills_csv')} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Services offered (comma-separated)</label>
                  <Input placeholder="MVP builds, Web apps, Client portals" {...register('services_csv')} />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Portfolio URL</label>
                <Input placeholder="https://yourportfolio.com" {...register('portfolio_url')} />
                {errors.portfolio_url && <p className="text-xs text-missing-foreground">{errors.portfolio_url.message}</p>}
              </div>

              {/* Contact Methods */}
              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Configured Contact Methods</span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setContactMethods((prev) => [...prev, { type: 'email', label: 'Email', value: '' }])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add contact
                  </Button>
                </div>
                {contactMethods.map((cm, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-12">
                    <select
                      value={cm.type}
                      onChange={(e) =>
                        setContactMethods((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, type: e.target.value as ContactMethod['type'] } : item,
                          ),
                        )
                      }
                      className="h-10 rounded-sm border border-border bg-surface px-2 text-xs sm:col-span-3"
                    >
                      <option value="email">Email</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="linkedin">LinkedIn</option>
                      <option value="calendly">Calendly</option>
                      <option value="website">Website</option>
                    </select>
                    <Input
                      className="sm:col-span-3"
                      placeholder="Label"
                      value={cm.label}
                      onChange={(e) =>
                        setContactMethods((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                        )
                      }
                    />
                    <Input
                      className="sm:col-span-5"
                      placeholder="you@domain.com or https://..."
                      value={cm.value}
                      onChange={(e) =>
                        setContactMethods((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setContactMethods((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {/* Social Links */}
              <div className="space-y-2 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Social Media Links</span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setSocialLinks((prev) => [...prev, { label: '', url: '' }])}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add link
                  </Button>
                </div>
                {socialLinks.map((sl, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-12">
                    <Input
                      className="sm:col-span-4"
                      placeholder="GitHub / LinkedIn / X"
                      value={sl.label}
                      onChange={(e) =>
                        setSocialLinks((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                        )
                      }
                    />
                    <Input
                      className="sm:col-span-7"
                      placeholder="https://..."
                      value={sl.url}
                      onChange={(e) =>
                        setSocialLinks((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item)),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setSocialLinks((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2.5 border-t border-border pt-4 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border text-primary"
                  {...register('is_public')}
                />
                <span>Make this profile publicly accessible at /p/{currentHandle || 'slug'}</span>
              </label>

              <div className="flex justify-end">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Save Profile'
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
