-- BriefReady Phase 2: Initial PostgreSQL Schema
-- Covers developer profiles, projects, requirement findings, questionnaires,
-- expiring questionnaire access tokens, questionnaire responses, brief versions,
-- client approvals, and notifications.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.project_source_channel as enum ('whatsapp', 'email', 'public_profile', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_workflow_status as enum (
    'draft',
    'analysing',
    'awaiting_client',
    'in_review',
    'approved_locked'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.requirement_status as enum ('confirmed', 'unclear', 'missing');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.requirement_provenance as enum ('client_message', 'client_answer', 'ai_suggestion');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.questionnaire_status as enum ('draft', 'active', 'closed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.brief_status as enum ('draft', 'in_review', 'approved', 'superseded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.approval_decision as enum ('approved', 'changes_requested');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum (
    'project_created',
    'enquiry_received',
    'questionnaire_completed',
    'brief_approved',
    'changes_requested',
    'system'
  );
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Helper trigger: updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Developer Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null,
  display_name text not null,
  headline text not null default '',
  bio text not null default '',
  specialties text[] not null default '{}',
  external_links jsonb not null default '[]'::jsonb,
  is_public boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_handle_format check (handle ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$')
);

create index if not exists idx_profiles_handle on public.profiles (handle);
create index if not exists idx_profiles_is_public on public.profiles (is_public) where is_public = true;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_name text;
  generated_handle text;
begin
  base_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, 'developer'), '@', 1), ''),
    'developer'
  );

  generated_handle := lower(regexp_replace(base_name, '[^a-zA-Z0-9]+', '-', 'g'));
  generated_handle := trim(both '-' from generated_handle);
  if length(generated_handle) < 3 then
    generated_handle := 'dev-' || substr(replace(new.id::text, '-', ''), 1, 8);
  else
    generated_handle := substr(generated_handle, 1, 36) || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  insert into public.profiles (user_id, handle, display_name, is_public)
  values (new.id, generated_handle, base_name, false)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Projects
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  client_name text not null default '',
  client_email text,
  source_channel public.project_source_channel not null default 'other',
  original_message text not null default '',
  status public.project_workflow_status not null default 'draft',
  readiness_score integer check (readiness_score is null or (readiness_score >= 0 and readiness_score <= 100)),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint projects_title_not_empty check (length(trim(title)) >= 2)
);

create index if not exists idx_projects_owner_id on public.projects (owner_id);
create index if not exists idx_projects_owner_status on public.projects (owner_id, status);
create index if not exists idx_projects_owner_updated on public.projects (owner_id, updated_at desc);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Requirement Findings (EvidenceTrace provenance)
-- ---------------------------------------------------------------------------
create table if not exists public.requirement_findings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  statement text not null,
  status public.requirement_status not null,
  provenance public.requirement_provenance not null,
  evidence jsonb not null default '[]'::jsonb,
  to_be_confirmed boolean not null default false,
  rationale text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_requirement_findings_project on public.requirement_findings (project_id);
create index if not exists idx_requirement_findings_owner on public.requirement_findings (owner_id);
create index if not exists idx_requirement_findings_status on public.requirement_findings (project_id, status);

drop trigger if exists trg_requirement_findings_updated_at on public.requirement_findings;
create trigger trg_requirement_findings_updated_at
  before update on public.requirement_findings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Questionnaires
-- ---------------------------------------------------------------------------
create table if not exists public.questionnaires (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  questions jsonb not null default '[]'::jsonb,
  status public.questionnaire_status not null default 'draft',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_questionnaires_project on public.questionnaires (project_id);
create index if not exists idx_questionnaires_owner on public.questionnaires (owner_id);

drop trigger if exists trg_questionnaires_updated_at on public.questionnaires;
create trigger trg_questionnaires_updated_at
  before update on public.questionnaires
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Secure Expiring Questionnaire Access Tokens (SHA-256 hash stored only)
-- ---------------------------------------------------------------------------
create table if not exists public.questionnaire_access_tokens (
  id uuid primary key default gen_random_uuid(),
  questionnaire_id uuid not null references public.questionnaires(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  token_hash text unique not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  max_uses integer not null default 1 check (max_uses >= 1 and max_uses <= 100),
  use_count integer not null default 0 check (use_count >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  constraint token_hash_sha256_hex check (token_hash ~ '^[a-f0-9]{64}$')
);

create index if not exists idx_q_tokens_hash on public.questionnaire_access_tokens (token_hash);
create index if not exists idx_q_tokens_questionnaire on public.questionnaire_access_tokens (questionnaire_id);
create index if not exists idx_q_tokens_owner on public.questionnaire_access_tokens (owner_id);

-- ---------------------------------------------------------------------------
-- 6. Questionnaire Responses
-- ---------------------------------------------------------------------------
create table if not exists public.questionnaire_responses (
  id uuid primary key default gen_random_uuid(),
  questionnaire_id uuid not null references public.questionnaires(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  token_id uuid references public.questionnaire_access_tokens(id) on delete set null,
  respondent_name text not null default '',
  respondent_email text,
  answers jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_q_responses_questionnaire on public.questionnaire_responses (questionnaire_id);
create index if not exists idx_q_responses_project on public.questionnaire_responses (project_id);
create index if not exists idx_q_responses_owner on public.questionnaire_responses (owner_id);

-- ---------------------------------------------------------------------------
-- 7. Brief Versions (ScopeLock / ScopeDiff foundation)
-- ---------------------------------------------------------------------------
create table if not exists public.brief_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  summary text not null default '',
  content jsonb not null default '{}'::jsonb,
  deliverables jsonb not null default '[]'::jsonb,
  acceptance_criteria jsonb not null default '[]'::jsonb,
  status public.brief_status not null default 'draft',
  is_locked boolean not null default false,
  locked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (project_id, version_number)
);

create index if not exists idx_brief_versions_project on public.brief_versions (project_id);
create index if not exists idx_brief_versions_owner on public.brief_versions (owner_id);

drop trigger if exists trg_brief_versions_updated_at on public.brief_versions;
create trigger trg_brief_versions_updated_at
  before update on public.brief_versions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Client Approvals
-- ---------------------------------------------------------------------------
create table if not exists public.client_approvals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  brief_version_id uuid not null references public.brief_versions(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  approver_name text not null,
  approver_email text not null,
  decision public.approval_decision not null,
  comments text not null default '',
  approved_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_client_approvals_project on public.client_approvals (project_id);
create index if not exists idx_client_approvals_brief on public.client_approvals (brief_version_id);
create index if not exists idx_client_approvals_owner on public.client_approvals (owner_id);

-- ---------------------------------------------------------------------------
-- 9. Notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  type public.notification_type not null default 'system',
  title text not null,
  message text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_owner_unread on public.notifications (owner_id, is_read, created_at desc);
