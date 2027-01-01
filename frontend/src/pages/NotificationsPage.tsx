import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Bell, Check, Loader2 } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/EmptyState'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useRealtimeTable } from '@/hooks/useRealtimeTable'
import {
  listNotifications,
  markNotificationRead,
  type NotificationRecord,
} from '@/services/notifications'

export function NotificationsPage() {
  useDocumentTitle('Notifications')
  const [items, setItems] = useState<NotificationRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await listNotifications()
      setItems(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useRealtimeTable('notifications', load)

  const handleMarkRead = async (id: string) => {
    setUpdatingId(id)
    try {
      await markNotificationRead(id)
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to mark notification as read.')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="In-app alerts stored in Supabase for your projects, questionnaire submissions, and approvals."
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          Loading notifications…
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Alerts for new enquiries, completed questionnaires, and brief approvals will appear here automatically."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className="shadow-subtle">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{item.title}</span>
                    {!item.is_read && <Badge variant="primary">Unread</Badge>}
                  </div>
                  {item.message && (
                    <p className="text-xs text-muted-foreground">{item.message}</p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>
                {!item.is_read && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={updatingId === item.id}
                    onClick={() => handleMarkRead(item.id)}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark read
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
