import { PageHeader } from '@/components/PageHeader'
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
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="shadow-subtle">
          <CardHeader>
            <CardTitle>Account &amp; Security</CardTitle>
            <CardDescription>Protected by Supabase Auth and PostgreSQL Row-Level Security.</CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            All privileged credentials (Gemini API key, Supabase service role, email provider keys)
            remain strictly server-side in Azure App Service Application Settings.
          </CardContent>
        </Card>
        <Card className="shadow-subtle">
          <CardHeader>
            <CardTitle>Email Notifications</CardTitle>
            <CardDescription>Resend / Brevo server-side transactional delivery.</CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Configure a verified sending domain in your email provider dashboard to deliver
            invitations and brief approvals to external client email addresses.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
