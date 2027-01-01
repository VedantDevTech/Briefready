-- Temporary, isolated Supabase persistence for Guest Demo Mode shareable questionnaires.
-- Never linked to auth.users or registered developer projects.
-- RLS is enabled with NO anon/authenticated policies; access is strictly via backend service_role.

create table if not exists public.guest_demo_questionnaires (
    id uuid primary key default gen_random_uuid(),
    share_token_hash text not null unique,
    owner_secret_hash text not null,
    title text not null,
    description text not null default '',
    questions jsonb not null default '[]'::jsonb,
    max_uses integer not null default 5 check (max_uses > 0 and max_uses <= 20),
    use_count integer not null default 0 check (use_count >= 0),
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
);

create index if not exists idx_guest_demo_q_expires_at
    on public.guest_demo_questionnaires (expires_at);

create table if not exists public.guest_demo_responses (
    id uuid primary key default gen_random_uuid(),
    questionnaire_id uuid not null
        references public.guest_demo_questionnaires(id) on delete cascade,
    respondent_name text not null default 'Guest Client',
    answers jsonb not null default '{}'::jsonb,
    submitted_at timestamptz not null default now()
);

create index if not exists idx_guest_demo_r_questionnaire_id
    on public.guest_demo_responses (questionnaire_id);

alter table public.guest_demo_questionnaires enable row level security;
alter table public.guest_demo_responses enable row level security;

revoke all on table public.guest_demo_questionnaires from anon, authenticated;
revoke all on table public.guest_demo_responses from anon, authenticated;

create or replace function public.prune_expired_guest_demo_records()
returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
    deleted_count integer;
begin
    delete from public.guest_demo_questionnaires
    where expires_at <= now();
    get diagnostics deleted_count = row_count;
    return deleted_count;
end;
$$;

revoke execute on function public.prune_expired_guest_demo_records() from public, anon, authenticated;
grant execute on function public.prune_expired_guest_demo_records() to service_role;
