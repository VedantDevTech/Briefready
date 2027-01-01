import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function SettingsPage() {
  useDocumentTitle('Settings')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage workspace preferences, notification channels, and account security."
      />
      <PlaceholderBanner
        phase="Phase 2+"
        title="Workspace settings placeholder"
        description="Account preferences and API/email notification controls will be enabled as authentication and backend services come online."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="shadow-subtle">
          <CardHeader>
            <CardTitle>Account &amp; Security</CardTitle>
            <CardDescription>Supabase Auth session management (Phase 2).</CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            All privileged credentials (Gemini API key, Supabase service role, email provider keys)
            remain strictly server-side.
          </CardContent>
        </Card>
        <Card className="shadow-subtle">
          <CardHeader>
            <CardTitle>Email Provider</CardTitle>
            <CardDescription>Resend or Brevo integration (Phase 5).</CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Configure sender addresses and client reminder templates once notification routes are
            implemented.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
