import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'

/**
 * Subscribe to Supabase Realtime postgres_changes on a table.
 * Gracefully no-ops when Supabase is not configured.
 */
export function useRealtimeTable(table: string, onChange: () => void) {
  useEffect(() => {
    if (!supabase) return
    const channel = supabase
      .channel(`realtime-${table}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        () => {
          onChange()
        },
      )
      .subscribe()

    return () => {
      void supabase?.removeChannel(channel)
    }
  }, [table, onChange])
}
