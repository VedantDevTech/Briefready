import { Bell } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { EmptyState } from '@/components/EmptyState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function NotificationsPage() {
  useDocumentTitle('Notifications')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="In-app and email alerts for new enquiries, completed questionnaires, and brief approvals."
      />
      <PlaceholderBanner
        phase="Phase 5"
        title="Notification pipeline pending"
        description="Supabase Realtime in-app alerts and transactional email delivery via Resend or Brevo will be implemented in Phase 5."
      />
      <EmptyState
        icon={Bell}
        title="No notifications"
        description="When email and realtime notifications are enabled, activity updates will appear here."
      />
    </div>
  )
}
