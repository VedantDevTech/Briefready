import { useParams } from 'react-router-dom'
import { Globe, Mail } from 'lucide-react'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function PublicDeveloperProfilePage() {
  const { handle } = useParams()
  useDocumentTitle(`Public Profile — ${handle ?? 'developer'}`)

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        phase="Illustrative Preview"
        title="Public developer profile template"
        description="Enquiry submission and live profile data from Supabase will be connected in Phases 2–4."
      />

      <Card className="shadow-card">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-xl">Alex Morgan</CardTitle>
              <CardDescription className="mt-1">
                Full-Stack Web &amp; SaaS Developer &middot; briefready.app/u/{handle ?? 'alex-dev'}
              </CardDescription>
            </div>
            <Badge variant="neutral">Illustrative profile</Badge>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Share your project goals below. BriefReady helps turn initial ideas into structured
            questions so our first conversation is clear and productive.
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Portfolio link (configurable)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Direct email (configurable)
            </span>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 border-t border-border pt-6">
          <h2 className="text-sm font-semibold text-foreground">Submit a project idea</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="client-name" className="text-xs font-medium text-foreground">
                Your name
              </label>
              <Input id="client-name" placeholder="Jordan Lee" disabled />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="client-email" className="text-xs font-medium text-foreground">
                Email address
              </label>
              <Input id="client-email" type="email" placeholder="jordan@company.com" disabled />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="project-idea" className="text-xs font-medium text-foreground">
              Tell me about your project
            </label>
            <Textarea
              id="project-idea"
              placeholder="Goals, rough timeline, key features, or reference sites..."
              disabled
            />
          </div>
          <Button type="button" disabled>
            Start Clarification Questionnaire (Phase 4)
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
