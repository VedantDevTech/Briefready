const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api'

let warmed = false

/**
 * Fires a single non-blocking GET /api/health request on app load to wake the
 * free-tier Azure App Service backend without blocking rendering or faking responses.
 */
export function warmupBackendInBackground(): void {
  if (warmed || typeof window === 'undefined') return
  warmed = true
  void fetch(`${API_BASE_URL}/health`, { method: 'GET', mode: 'cors' }).catch(() => {
    // Non-blocking warm-up; errors are handled truthfully on actual user actions.
  })
}
