-- BriefReady Phase 5: Extended Public Developer Profile & Client Intake RPC
-- Adds avatar_url, services, portfolio_url, social_links, and contact_methods
-- to public.profiles and defines a privacy-safe SECURITY DEFINER RPC for
-- unauthenticated client enquiries submitted at /p/:username.

alter table public.profiles
  add column if not exists avatar_url text not null default '',
  add column if not exists services text[] not null default '{}',
  add column if not exists portfolio_url text not null default '',
  add column if not exists social_links jsonb not null default '[]'::jsonb,
  add column if not exists contact_methods jsonb not null default '[]'::jsonb;

-- ---------------------------------------------------------------------------
-- Secure RPC: Submit a public client enquiry to a published developer profile
-- Clients do not require registration. Never exposes developer user_id, private
-- emails, or other projects.
-- ---------------------------------------------------------------------------
create or replace function public.submit_public_enquiry(
  p_handle text,
  p_client_name text,
  p_client_email text,
  p_project_title text,
  p_original_message text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_project_id uuid;
begin
  select user_id
  into v_owner_id
  from public.profiles
  where handle = lower(trim(p_handle))
    and is_public = true;

  if not found then
    raise exception 'Public developer profile not found' using errcode = 'P0002';
  end if;

  insert into public.projects (
    owner_id,
    title,
    client_name,
    client_email,
    source_channel,
    original_message,
    status
  )
  values (
    v_owner_id,
    trim(p_project_title),
    trim(p_client_name),
    nullif(trim(coalesce(p_client_email, '')), ''),
    'public_profile',
    p_original_message,
    'draft'
  )
  returning id into v_project_id;

  insert into public.notifications (
    owner_id,
    project_id,
    type,
    title,
    message
  )
  values (
    v_owner_id,
    v_project_id,
    'enquiry_received',
    'New client enquiry received',
    trim(p_client_name) || ' submitted a project request via your public profile.'
  );

  return v_project_id;
end;
$$;

revoke all on function public.submit_public_enquiry(text, text, text, text, text) from public;
grant execute on function public.submit_public_enquiry(text, text, text, text, text) to anon, authenticated;
