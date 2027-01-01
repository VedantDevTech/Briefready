import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertCircle, ExternalLink, Loader2 } from 'lucide-react'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { isSupabaseConfigured } from '@/lib/supabase'
import { getPublicProfileByHandle } from '@/services/profiles'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

interface PublicProfileData {
  handle: string
  display_name: string
  headline: string
  bio: string
  specialties: string[]
  external_links: { label: string; url: string }[]
}

export function PublicDeveloperProfilePage() {
  const { handle } = useParams()
  useDocumentTitle(`Public Profile — ${handle ?? 'developer'}`)
  const [profile, setProfile] = useState<PublicProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!handle) {
      setLoading(false)
      setError('Profile handle is missing.')
      return
    }
    if (!isSupabaseConfigured) {
      setLoading(false)
      setError(null)
      return
    }
    let active = true
    setLoading(true)
    getPublicProfileByHandle(handle)
      .then((data) => {
        if (!active) return
        setProfile(data)
        setError(data ? null : 'This public developer profile was not found or is private.')
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load public profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [handle])

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border bg-surface py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        Loading developer profile…
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {!isSupabaseConfigured && (
        <PlaceholderBanner
          phase="Configuration required"
          title="Supabase not configured"
          description="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env to load live public developer profiles."
        />
      )}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-foreground"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : profile ? (
        <Card className="shadow-card">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-xl">{profile.display_name}</CardTitle>
                <CardDescription className="mt-1">
                  {profile.headline || 'Developer'} &middot; briefready.app/u/{profile.handle}
                </CardDescription>
              </div>
              <Badge variant="confirmed">Public Profile</Badge>
            </div>
            {profile.bio && (
              <p className="text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>
            )}
            {profile.specialties.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {profile.specialties.map((item) => (
                  <Badge key={item} variant="neutral">
                    {item}
                  </Badge>
                ))}
              </div>
            )}
            {profile.external_links.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {profile.external_links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    {link.label}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-4 border-t border-border pt-6">
            <h2 className="text-sm font-semibold text-foreground">Submit a project idea</h2>
            <p className="text-xs text-muted-foreground">
              Direct AI-assisted enquiry intake connects in Phase 4.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input placeholder="Your name" disabled />
              <Input type="email" placeholder="you@company.com" disabled />
            </div>
            <Textarea placeholder="Goals, timeline, key features, or reference sites..." disabled />
            <Button type="button" disabled>
              Start Clarification Questionnaire (Phase 4)
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
