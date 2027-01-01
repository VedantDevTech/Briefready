import { supabase } from '@/lib/supabase'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api'

export interface ContactMethod {
  type: 'email' | 'whatsapp' | 'linkedin' | 'calendly' | 'website' | 'other'
  label: string
  value: string
}

export interface SocialLink {
  label: string
  url: string
}

export interface ProfileRecord {
  user_id: string
  handle: string
  display_name: string
  headline: string
  bio: string
  avatar_url: string
  specialties: string[]
  services: string[]
  portfolio_url: string
  social_links: SocialLink[]
  contact_methods: ContactMethod[]
  is_public: boolean
  created_at: string
  updated_at: string
}

export interface PublicPortalProfile {
  handle: string
  display_name: string
  headline: string
  bio: string
  avatar_url: string
  specialties: string[]
  services: string[]
  portfolio_url: string
  social_links: SocialLink[]
  contact_methods: ContactMethod[]
}

export interface UpdateProfileInput {
  handle: string
  display_name: string
  headline: string
  bio: string
  avatar_url: string
  specialties: string[]
  services: string[]
  portfolio_url: string
  social_links: SocialLink[]
  contact_methods: ContactMethod[]
  is_public: boolean
}

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.',
    )
  }
  return supabase
}

export async function getMyProfile(userId: string): Promise<ProfileRecord | null> {
  const client = requireClient()
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as ProfileRecord | null
}

export async function updateMyProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<ProfileRecord> {
  const client = requireClient()
  const { data, error } = await client
    .from('profiles')
    .update({
      handle: input.handle.trim().toLowerCase(),
      display_name: input.display_name.trim(),
      headline: input.headline.trim(),
      bio: input.bio.trim(),
      avatar_url: input.avatar_url.trim(),
      specialties: input.specialties,
      services: input.services,
      portfolio_url: input.portfolio_url.trim(),
      social_links: input.social_links,
      contact_methods: input.contact_methods,
      is_public: input.is_public,
    })
    .eq('user_id', userId)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as ProfileRecord
}

export async function fetchPublicPortalProfile(username: string): Promise<PublicPortalProfile> {
  const response = await fetch(`${API_BASE_URL}/public/p/${encodeURIComponent(username.trim().toLowerCase())}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    let msg = 'Public developer profile not found or is currently private.'
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as PublicPortalProfile
}

export async function submitPublicEnquiry(
  username: string,
  payload: {
    client_name: string
    client_email: string
    project_title: string
    project_description: string
    budget_range?: string
    timeline?: string
    reference_urls?: string[]
    website?: string
  },
): Promise<{ enquiry_id: string; message: string }> {
  const response = await fetch(
    `${API_BASE_URL}/public/p/${encodeURIComponent(username.trim().toLowerCase())}/enquiries`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    },
  )
  if (!response.ok) {
    let msg = `Unable to submit enquiry (status ${response.status}).`
    try {
      const err = (await response.json()) as { detail?: string }
      if (err.detail) msg = err.detail
    } catch {
      // Keep fallback
    }
    throw new Error(msg)
  }
  return (await response.json()) as { enquiry_id: string; message: string }
}
