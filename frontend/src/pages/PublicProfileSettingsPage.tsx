import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function PublicProfileSettingsPage() {
  useDocumentTitle('My Public Profile')

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Public Profile"
        description="Configure the permanent BriefReady link you share on portfolios, social media, and freelancing platforms."
        actions={
          <Link to="/u/alex-dev" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Preview sample profile
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <PlaceholderBanner
        phase="Phase 2"
        title="Profile editing not connected yet"
        description="Saving your public handle, bio, specialties, and external contact links will be wired to Supabase in Phase 2."
      />

      <Card className="shadow-subtle">
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>
            Fields below illustrate the configuration schema for your public intake page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="profile-handle" className="text-xs font-medium text-foreground">
                Public handle
              </label>
              <Input id="profile-handle" placeholder="briefready.app/u/your-handle" disabled />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="profile-headline" className="text-xs font-medium text-foreground">
                Headline
              </label>
              <Input id="profile-headline" placeholder="Full-Stack Web Developer" disabled />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-bio" className="text-xs font-medium text-foreground">
              Short introduction
            </label>
            <Textarea
              id="profile-bio"
              placeholder="Explain what clients should share when submitting a project request..."
              disabled
            />
          </div>
          <div className="flex justify-end border-t border-border pt-4">
            <Button type="button" disabled>
              Save changes (Phase 2)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
