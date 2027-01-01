import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  Globe,
  Link2,
  MessageSquareText,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { WorkspacePreview } from '@/features/landing/WorkspacePreview'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/utils'

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: MessageSquareText,
    title: 'Paste a project request',
    description:
      'Bring in a raw message from WhatsApp, email, or a client enquiry. BriefReady preserves the original text as the source of truth.',
  },
  {
    step: '02',
    icon: SearchCheck,
    title: 'Analyse and identify missing details',
    description:
      'Separate confirmed statements from unclear assumptions and missing requirements, with direct source evidence attached.',
  },
  {
    step: '03',
    icon: ClipboardList,
    title: 'Share a personalised questionnaire',
    description:
      'Send a secure, adaptive clarification link tailored to the exact gaps, conflicts, and preferences of that project.',
  },
  {
    step: '04',
    icon: FileCheck2,
    title: 'Receive responses and finalise the scope',
    description:
      'Synchronise client answers into an editable project brief, approve deliverables and acceptance criteria, and lock the version.',
  },
]

const FEATURES = [
  {
    icon: SearchCheck,
    title: 'Evidence-backed analysis',
    description:
      'Every confirmed and unclear finding links back to exact quotes from the original request through EvidenceTrace.',
  },
  {
    icon: ClipboardList,
    title: 'Smart client questionnaires',
    description:
      'Generate project-specific, adaptive questions with budgets, timelines, visual style selectors, and reference links.',
  },
  {
    icon: Globe,
    title: 'Public developer profiles',
    description:
      'Share a permanent BriefReady intake page so inbound clients can submit structured requests directly from your portfolio.',
  },
  {
    icon: ShieldCheck,
    title: 'Scope protection',
    description:
      'Prevent unsupported assumptions with ScopeGuard, flag contradictory requests with ConflictDetect, and track edits with ScopeDiff.',
  },
  {
    icon: Users,
    title: 'Client collaboration',
    description:
      'Keep developers and clients aligned in one view that clearly distinguishes client statements, answers, and AI suggestions.',
  },
  {
    icon: FileCheck2,
    title: 'Project brief finalisation',
    description:
      'Convert approved clarifications into an editable brief with confirmed deliverables, acceptance criteria, and ScopeLock.',
  },
]

const PROFILE_CHANNELS = [
  'Portfolio header',
  'Freelancing platforms',
  'LinkedIn & social bios',
  'Email signature',
]

export function LandingPage() {
  useDocumentTitle('Clear project requirements before development begins')

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-border bg-surface">
        <div className="container py-16 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="primary" className="mb-5">
              Client intake &amp; requirement engineering
            </Badge>
            <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.12]">
              Turn vague client requests into clear project requirements.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              BriefReady helps freelancers and teams analyse incomplete requests, generate
              personalised client questionnaires and establish a verified project scope before
              development begins.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/demo"
                className={cn(buttonVariants({ variant: 'default', size: 'lg' }))}
              >
                Try Live Demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/signup"
                className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }))}
              >
                Get Started Free
              </Link>
              <a
                href="#how-it-works"
                className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }))}
              >
                See How It Works
              </a>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Preview below uses illustrative sample data showing EvidenceTrace and ScopeGuard in action.
            </p>
          </div>

          <div className="mx-auto mt-12 max-w-5xl">
            <WorkspacePreview />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="scroll-mt-16 border-b border-border bg-background">
        <div className="container py-16 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              How it works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              From scattered messages to an approved brief
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              A structured four-step workflow designed to eliminate guesswork without adding friction
              for your clients.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map(({ step, icon: Icon, title, description }) => (
              <Card key={step} className="shadow-subtle">
                <CardContent className="flex h-full flex-col p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-background text-primary">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                      Step {step}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="scroll-mt-16 border-b border-border bg-surface">
        <div className="container py-16 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Capabilities
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Built for responsible requirement clarity
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Never present assumptions as confirmed requirements. Every finding, question, and
              deliverable stays transparent and editable.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-lg border border-border bg-background/60 p-6 transition-colors hover:bg-surface"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-sm border border-border bg-surface text-primary shadow-subtle">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Public Developer Profile Section */}
      <section id="public-profile" className="scroll-mt-16 border-b border-border bg-background">
        <div className="container py-16 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                For freelancers &amp; teams
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                One permanent intake link for every channel
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Stop fielding half-finished project requests across disconnected chats. Share your
                public BriefReady profile so prospective clients can submit their idea directly or
                reach you through your configured contact links.
              </p>
              <ul className="grid grid-cols-2 gap-2.5 pt-1 text-sm text-foreground">
                {PROFILE_CHANNELS.map((channel) => (
                  <li key={channel} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-confirmed" aria-hidden="true" />
                    <span>{channel}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/signup"
                  className={buttonVariants({ variant: 'secondary', size: 'default' })}
                >
                  Create your public profile
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  to="/app/profile"
                  className={buttonVariants({ variant: 'ghost', size: 'default' })}
                >
                  Configure profile
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <Card className="overflow-hidden shadow-card">
                <div className="flex items-center justify-between border-b border-border bg-background px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Link2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    briefready.app/p/your-name
                  </span>
                  <Badge variant="neutral">Illustrative profile</Badge>
                </div>
                <CardContent className="space-y-5 p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-base font-semibold text-foreground">Alex Morgan</h3>
                      <p className="text-sm text-muted-foreground">
                        Full-Stack Web &amp; SaaS Developer
                      </p>
                    </div>
                    <Badge variant="confirmed">Accepting enquiries</Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Share a short description of what you are building. BriefReady will ask a few
                    focused follow-up questions so we can start our first call with a clear scope.
                  </p>
                  <div className="rounded-md border border-border bg-background p-4">
                    <p className="text-xs font-medium text-foreground">Submit a project idea</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Clients can paste their goals, target launch window, and reference links.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-sm border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground">
                        Web apps
                      </span>
                      <span className="rounded-sm border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground">
                        Client portals
                      </span>
                      <span className="rounded-sm border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground">
                        MVP builds
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-surface">
        <div className="container py-16 lg:py-20">
          <div className="mx-auto max-w-3xl rounded-lg border border-border bg-background px-6 py-12 text-center sm:px-12">
            <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-sm bg-primary-soft text-primary">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Start clarifying scope before you write code
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Start turning vague client messages into verified, client-approved project briefs
              before development begins.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/app"
                className={buttonVariants({ variant: 'default', size: 'lg' })}
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/signup"
                className={buttonVariants({ variant: 'secondary', size: 'lg' })}
              >
                Get started
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
