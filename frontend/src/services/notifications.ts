import { supabase } from '@/lib/supabase'

export interface NotificationRecord {
  id: string
  owner_id: string
  project_id: string | null
  type: string
  title: string
  message: string
  is_read: boolean
  created_at: string
}

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.',
    )
  }
  return supabase
}

export async function listNotifications(): Promise<NotificationRecord[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw new Error(error.message)
  return (data ?? []) as NotificationRecord[]
}

export async function markNotificationRead(id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('notifications').update({ is_read: true }).eq('id', id)
  if (error) throw new Error(error.message)
}
