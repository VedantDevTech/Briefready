import { MessageSquareText } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { EmptyState } from '@/components/EmptyState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function ClientResponsesPage() {
  useDocumentTitle('Client Responses')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Responses"
        description="Review submitted clarification answers before syncing them into project briefs."
      />
      <PlaceholderBanner
        phase="Phase 4"
        title="Response synchronisation pending"
        description="Completed client questionnaires and real-time Supabase updates will be connected in Phase 4."
      />
      <EmptyState
        icon={MessageSquareText}
        title="No client responses received"
        description="Once secure public questionnaires are live in Phase 4, client answers will appear here clearly separated from original statements and AI suggestions."
      />
    </div>
  )
}
