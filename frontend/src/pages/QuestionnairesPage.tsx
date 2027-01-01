import { Link } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { EmptyState } from '@/components/EmptyState'
import { buttonVariants } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function QuestionnairesPage() {
  useDocumentTitle('Questionnaires')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Questionnaires"
        description="Manage adaptive, project-specific clarification forms and secure client links."
      />
      <PlaceholderBanner
        phase="Phase 4"
        title="Questionnaire builder pending"
        description="AI-generated adaptive forms with conditional logic, budgets, date pickers, color selection, and visual preference selectors will be built in Phase 4."
      />
      <EmptyState
        icon={ClipboardList}
        title="No questionnaires created yet"
        description="Preview the public client questionnaire shell to see the dedicated layout clients will receive."
        action={
          <Link
            to="/q/sample-questionnaire"
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            Preview client questionnaire layout
          </Link>
        }
      />
    </div>
  )
}
