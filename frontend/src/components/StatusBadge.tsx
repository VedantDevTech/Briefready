import { AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { RequirementStatus } from '@/types'

const STATUS_META: Record<
  RequirementStatus,
  { label: string; icon: typeof CheckCircle2 }
> = {
  confirmed: { label: 'Confirmed', icon: CheckCircle2 },
  unclear: { label: 'Unclear', icon: HelpCircle },
  missing: { label: 'Missing', icon: AlertCircle },
}

export function StatusBadge({ status }: { status: RequirementStatus }) {
  const { label, icon: Icon } = STATUS_META[status]
  return (
    <Badge variant={status}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </Badge>
  )
}
