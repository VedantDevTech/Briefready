import { supabase } from '@/lib/supabase'

export interface ProfileRecord {
  user_id: string
  handle: string
  display_name: string
  headline: string
  bio: string
  specialties: string[]
  external_links: { label: string; url: string }[]
  is_public: boolean
  created_at: string
  updated_at: string
}

export interface UpdateProfileInput {
  handle: string
  display_name: string
  headline: string
  bio: string
  specialties: string[]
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
      specialties: input.specialties,
      is_public: input.is_public,
    })
    .eq('user_id', userId)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data as ProfileRecord
}

export async function getPublicProfileByHandle(
  handle: string,
): Promise<Omit<ProfileRecord, 'user_id' | 'is_public' | 'created_at' | 'updated_at'> | null> {
  const client = requireClient()
  const { data, error } = await client
    .from('profiles')
    .select('handle, display_name, headline, bio, specialties, external_links')
    .eq('handle', handle.trim().toLowerCase())
    .eq('is_public', true)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as Omit<ProfileRecord, 'user_id' | 'is_public' | 'created_at' | 'updated_at'> | null
}
