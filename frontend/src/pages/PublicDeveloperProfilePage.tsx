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
  Sparkles,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { QuestionnaireRenderer } from '@/components/questionnaire/QuestionnaireRenderer'
import {
  analyseAndGeneratePublicIntake,
  completePublicAiIntake,
  fetchPublicPortalProfile,
  submitPublicEnquiry,
  type ContactMethod,
  type PublicAiIntakeGenerated,
  type PublicPortalProfile,
} from '@/services/profiles'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const enquirySchema = z.object({
  client_name: z.string().min(2, 'Enter your name').max(120),
  client_email: z.string().email('Enter a valid email address'),
  project_title: z.string().min(3, 'Enter a short project title').max(160),
  project_description: z.string().min(20, 'Please describe your project (min 20 characters)').max(15000),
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
  const [intakeStep, setIntakeStep] = useState<'describe' | 'questionnaire' | 'done'>('describe')
  const [formSnapshot, setFormSnapshot] = useState<EnquiryFormValues | null>(null)
  const [idempotencyKey] = useState(() => `intake-${crypto.randomUUID()}`)
  const [generated, setGenerated] = useState<PublicAiIntakeGenerated | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [submittingFinal, setSubmittingFinal] = useState(false)
  const [doneResult, setDoneResult] = useState<{
    emailStatus?: string
    emailDetail?: string
    duplicate?: boolean
  } | null>(null)

  const {
    register,
    handleSubmit,
    getValues,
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

  const handleGenerateQuestionnaire = async (values: EnquiryFormValues) => {
    setAiError(null)
    setFormSnapshot(values)
    try {
      const result = await analyseAndGeneratePublicIntake(slug, {
        project_title: values.project_title,
        project_description: values.project_description,
        include_visual_preferences: true,
        website: values.website,
      })
      setGenerated(result)
      setIntakeStep('questionnaire')
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate questionnaire right now.')
    }
  }

  const handleDirectFallbackSubmit = async () => {
    const values = getValues()
    if (!values.client_name || !values.client_email || !values.project_title || values.project_description.length < 20) {
      setAiError('Please fill in your name, email, title, and at least 20 characters describing your project.')
      return
    }
    setAiError(null)
    setSubmittingFinal(true)
    try {
      await submitPublicEnquiry(slug, {
        client_name: values.client_name,
        client_email: values.client_email,
        project_title: values.project_title,
        project_description: values.project_description,
        website: values.website,
      })
      setDoneResult({ emailStatus: 'not_configured' })
      setIntakeStep('done')
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Failed to submit enquiry.')
    } finally {
      setSubmittingFinal(false)
    }
  }

  const handleCompleteIntake = async (data: {
    respondent_name: string
    respondent_email: string
    answers: Record<string, unknown>
    skipped_question_ids: string[]
    unanswered_question_ids: string[]
  }) => {
    if (!generated || !formSnapshot) return
    setAiError(null)
    setSubmittingFinal(true)
    try {
      const resp = await completePublicAiIntake(slug, {
        idempotency_key: idempotencyKey,
        client_name: formSnapshot.client_name,
        client_email: formSnapshot.client_email,
        project_title: formSnapshot.project_title,
        original_message: formSnapshot.project_description,
        readiness_score: generated.readiness_score,
        findings: generated.findings,
        questionnaire_title: generated.questionnaire.title,
        questionnaire_description: generated.questionnaire.description,
        questions: generated.questionnaire.questions,
        intake_signature: generated.intake_signature,
        answers: data.answers,
        skipped_question_ids: data.skipped_question_ids,
        unanswered_question_ids: data.unanswered_question_ids,
        website: formSnapshot.website,
      })
      setDoneResult({
        emailStatus: resp.email_delivery?.status,
        emailDetail: resp.email_delivery?.detail,
        duplicate: resp.duplicate,
      })
      setIntakeStep('done')
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Failed to submit your clarified requirements.')
    } finally {
      setSubmittingFinal(false)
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

          <div className="flex flex-wrap gap-3 pt-1">
            <Button type="button" onClick={() => setShowEnquiryForm(true)}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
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
                  <Badge key={service} variant="primary">{service}</Badge>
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
                  <Badge key={skill} variant="neutral">{skill}</Badge>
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

      {showEnquiryForm && (
        <Card className="shadow-card">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                {intakeStep === 'describe'
                  ? 'Step 1 of 2 — Describe Your Project'
                  : intakeStep === 'questionnaire'
                    ? 'Step 2 of 2 — Personalised Clarification Questions'
                    : 'Project Requirements Submitted'}
              </CardTitle>
              {generated && intakeStep === 'questionnaire' && (
                <Badge variant="primary">Readiness: {generated.readiness_score}/100</Badge>
              )}
            </div>
            <CardDescription>
              {intakeStep === 'describe'
                ? `No registration required. Share your idea and BriefReady will generate tailored follow-up questions for ${profile.display_name}.`
                : intakeStep === 'questionnaire'
                  ? generated?.questionnaire.description || 'Answer what you know — undecided items stay marked "To be confirmed".'
                  : `Your project details and answers have been saved securely to ${profile.display_name}'s workspace.`}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {aiError && (
              <div role="alert" className="flex items-start gap-2 rounded-sm border border-missing-border bg-missing-bg px-3 py-2.5 text-xs text-missing-foreground">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{aiError}</span>
              </div>
            )}

            {intakeStep === 'describe' && (
              <form className="space-y-4" onSubmit={handleSubmit(handleGenerateQuestionnaire)} noValidate>
                <input type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" {...register('website')} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Your name *</label>
                    <Input placeholder="Jordan Lee" {...register('client_name')} />
                    {errors.client_name && <p className="text-xs text-missing-foreground">{errors.client_name.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Your email *</label>
                    <Input type="email" placeholder="jordan@company.com" {...register('client_email')} />
                    {errors.client_email && <p className="text-xs text-missing-foreground">{errors.client_email.message}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Project title *</label>
                  <Input placeholder="e.g. Clinic Appointment Website" {...register('project_title')} />
                  {errors.project_title && <p className="text-xs text-missing-foreground">{errors.project_title.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Describe your project idea *</label>
                  <Textarea
                    className="min-h-[140px]"
                    placeholder="What problem are you solving, key features, rough goals, or constraints? It's okay if details are still incomplete."
                    {...register('project_description')}
                  />
                  {errors.project_description && <p className="text-xs text-missing-foreground">{errors.project_description.message}</p>}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                  <Button type="button" variant="secondary" disabled={isSubmitting || submittingFinal} onClick={handleDirectFallbackSubmit}>
                    <Send className="h-3.5 w-3.5" />
                    Send directly without AI
                  </Button>
                  <Button type="submit" disabled={isSubmitting || submittingFinal}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analysing &amp; generating questions…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Generate Personalised Questionnaire
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}

            {intakeStep === 'questionnaire' && generated && (
              <div className="space-y-4">
                <p className="rounded-sm border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
                  {generated.readiness_disclaimer}
                </p>
                <QuestionnaireRenderer
                  questions={generated.questionnaire.questions}
                  previewMode={false}
                  submitting={submittingFinal}
                  onSubmit={handleCompleteIntake}
                />
              </div>
            )}

            {intakeStep === 'done' && (
              <div className="flex flex-col items-center py-8 text-center">
                <CheckCircle2 className="mb-3 h-10 w-10 text-confirmed" />
                <p className="text-base font-semibold text-foreground">
                  {doneResult?.duplicate ? 'Submission already received' : 'Enquiry & answers received'}
                </p>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  Thank you! {profile.display_name} now has your project enquiry, structured
                  clarifications, and a synced draft brief. Unanswered items remain marked To be
                  confirmed.
                </p>
                {doneResult?.emailStatus && (
                  <p className="mt-3 rounded-sm border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground">
                    Email confirmation status: <strong>{doneResult.emailStatus}</strong>
                    {doneResult.emailDetail ? ` — ${doneResult.emailDetail}` : ''}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
