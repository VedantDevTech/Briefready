import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  Send,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  fetchPublicPortalProfile,
  submitPublicEnquiry,
  type ContactMethod,
  type PublicPortalProfile,
} from '@/services/profiles'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const enquirySchema = z.object({
  client_name: z.string().min(2, 'Enter your name').max(120),
  client_email: z.string().email('Enter a valid email address'),
  project_title: z.string().min(3, 'Enter a short project title').max(160),
  project_description: z.string().min(20, 'Please describe your project (min 20 characters)').max(15000),
  budget_range: z.string().max(120).default(''),
  timeline: z.string().max(120).default(''),
  reference_url: z.string().url('Enter a valid URL').or(z.literal('')).default(''),
  website: z.string().default(''),
})

type EnquiryFormValues = z.infer<typeof enquirySchema>

function resolveContactHref(method: ContactMethod): string {
  const val = method.value.trim()
  if (method.type === 'email' && !val.startsWith('mailto:')) return `mailto:${val}`
  if (method.type === 'whatsapp' && !val.startsWith('http')) {
    const digits = val.replace(/\D/g, '')
    return `https://wa.me/${digits}`
  }
  return val
}

export function PublicDeveloperProfilePage() {
  const { username, handle } = useParams()
  const slug = username ?? handle ?? ''
  useDocumentTitle(slug ? `${slug} — BriefReady` : 'Developer Profile')

  const [profile, setProfile] = useState<PublicPortalProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showEnquiryForm, setShowEnquiryForm] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submittedEnquiryId, setSubmittedEnquiryId] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
  })

  useEffect(() => {
    if (!slug) {
      setLoading(false)
      setError('Profile slug is missing.')
      return
    }
    let active = true
    setLoading(true)
    fetchPublicPortalProfile(slug)
      .then((data) => {
        if (!active) return
        setProfile(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load public profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug])

  const onSubmitEnquiry = async (values: EnquiryFormValues) => {
    setSubmitError(null)
    try {
      const resp = await submitPublicEnquiry(slug, {
        client_name: values.client_name,
        client_email: values.client_email,
        project_title: values.project_title,
        project_description: values.project_description,
        budget_range: values.budget_range,
        timeline: values.timeline,
        reference_urls: values.reference_url ? [values.reference_url] : [],
        website: values.website,
      })
      setSubmittedEnquiryId(resp.enquiry_id)
      reset()
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit enquiry.')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        Loading profile…
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-md border border-missing-border bg-missing-bg px-4 py-4 text-sm text-missing-foreground"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{error ?? 'Public developer profile not found.'}</span>
      </div>
    )
  }

  const primaryContact = profile.contact_methods[0]

  return (
    <div className="space-y-6">
      <Card className="shadow-card">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  className="h-16 w-16 rounded-full border border-border object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary">
                  {profile.display_name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <CardTitle className="text-xl">{profile.display_name}</CardTitle>
                <CardDescription className="mt-1">
                  {profile.headline || 'Developer'} &middot; /p/{profile.handle}
                </CardDescription>
              </div>
            </div>
            <Badge variant="confirmed">Available for enquiries</Badge>
          </div>

          {profile.bio && (
            <p className="text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>
          )}

          {/* Primary actions */}
          <div className="flex flex-wrap gap-3 pt-1">
            <Button type="button" onClick={() => setShowEnquiryForm(true)}>
              <Send className="h-4 w-4" aria-hidden="true" />
              Submit Project Requirements
            </Button>
            {primaryContact && (
              <a
                href={resolveContactHref(primaryContact)}
                target={primaryContact.type === 'email' ? undefined : '_blank'}
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-sm border border-border bg-surface px-4 text-sm font-medium text-foreground shadow-subtle hover:bg-muted"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Contact Developer ({primaryContact.label})
              </a>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-5 border-t border-border pt-5">
          {profile.services.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Services Offered
              </h2>
              <div className="flex flex-wrap gap-2">
                {profile.services.map((service) => (
                  <Badge key={service} variant="primary">
                    {service}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {profile.specialties.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Skills
              </h2>
              <div className="flex flex-wrap gap-2">
                {profile.specialties.map((skill) => (
                  <Badge key={skill} variant="neutral">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {(profile.portfolio_url || profile.social_links.length > 0) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {profile.portfolio_url && (
                <a
                  href={profile.portfolio_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Portfolio
                </a>
              )}
              {profile.social_links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  {link.label}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* No-registration client enquiry form */}
      {showEnquiryForm && (
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Submit Project Requirements</CardTitle>
            <CardDescription>
              No registration required. Your enquiry goes directly to {profile.display_name}&apos;s
              BriefReady workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {submittedEnquiryId ? (
              <div className="flex flex-col items-center py-8 text-center">
                <CheckCircle2 className="mb-3 h-10 w-10 text-confirmed" aria-hidden="true" />
                <p className="text-base font-semibold text-foreground">Enquiry received</p>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  Thank you! {profile.display_name} has received your project details and can follow
                  up with a personalised clarification questionnaire.
                </p>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit(onSubmitEnquiry)} noValidate>
                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-sm border border-missing-border bg-missing-bg px-3 py-2.5 text-xs text-missing-foreground"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Honeypot anti-spam field */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                  {...register('website')}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Your name *</label>
                    <Input placeholder="Jordan Lee" {...register('client_name')} />
                    {errors.client_name && (
                      <p className="text-xs text-missing-foreground">{errors.client_name.message}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Your email *</label>
                    <Input type="email" placeholder="jordan@company.com" {...register('client_email')} />
                    {errors.client_email && (
                      <p className="text-xs text-missing-foreground">{errors.client_email.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Project title *</label>
                  <Input placeholder="e.g. Clinic Appointment Website" {...register('project_title')} />
                  {errors.project_title && (
                    <p className="text-xs text-missing-foreground">{errors.project_title.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Describe your project requirements *
                  </label>
                  <Textarea
                    className="min-h-[140px]"
                    placeholder="What problem are you solving, what key features do you need, and who are your users?"
                    {...register('project_description')}
                  />
                  {errors.project_description && (
                    <p className="text-xs text-missing-foreground">{errors.project_description.message}</p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Budget (optional)</label>
                    <Input placeholder="e.g. $5,000 – $8,000" {...register('budget_range')} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Timeline (optional)</label>
                    <Input placeholder="e.g. 6 weeks" {...register('timeline')} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Reference link (optional)</label>
                    <Input placeholder="https://example.com" {...register('reference_url')} />
                    {errors.reference_url && (
                      <p className="text-xs text-missing-foreground">{errors.reference_url.message}</p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Submitting…
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Send Enquiry
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
