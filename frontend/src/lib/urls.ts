/**
 * Returns the canonical public frontend origin for generated profile,
 * questionnaire, and brief approval links.
 */
export function getPublicAppOrigin(): string {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin
  }
  return 'https://briefready.vedantai.me'
}
