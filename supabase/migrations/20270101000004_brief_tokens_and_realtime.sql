-- BriefReady Phase 6: Brief Review Tokens, ScopeLock Approval RPC, Email Delivery Tracking & Realtime

-- Track truthful email delivery state on notifications
alter table public.notifications
  add column if not exists email_delivery_status text not null default 'not_configured'
  check (email_delivery_status in ('not_configured', 'pending', 'sent', 'failed'));

-- Secure expiring tokens for client brief review & approval links (SHA-256 hash only)
create table if not exists public.brief_access_tokens (
  id uuid primary key default gen_random_uuid(),
  brief_version_id uuid not null references public.brief_versions(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  token_hash text unique not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  max_uses integer not null default 5 check (max_uses >= 1 and max_uses <= 50),
  use_count integer not null default 0 check (use_count >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  constraint brief_token_hash_sha256_hex check (token_hash ~ '^[a-f0-9]{64}$')
);

create index if not exists idx_brief_tokens_hash on public.brief_access_tokens (token_hash);
create index if not exists idx_brief_tokens_brief on public.brief_access_tokens (brief_version_id);
create index if not exists idx_brief_tokens_owner on public.brief_access_tokens (owner_id);

alter table public.brief_access_tokens enable row level security;

drop policy if exists "brief_tokens_select_own" on public.brief_access_tokens;
create policy "brief_tokens_select_own"
  on public.brief_access_tokens for select
  using (auth.uid() = owner_id);

drop policy if exists "brief_tokens_insert_own" on public.brief_access_tokens;
create policy "brief_tokens_insert_own"
  on public.brief_access_tokens for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.brief_versions b
      where b.id = brief_version_id and b.project_id = project_id and b.owner_id = auth.uid()
    )
  );

drop policy if exists "brief_tokens_update_own" on public.brief_access_tokens;
create policy "brief_tokens_update_own"
  on public.brief_access_tokens for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- Secure RPC: Fetch brief version by SHA-256 expiring token
-- ---------------------------------------------------------------------------
create or replace function public.get_brief_by_token(p_raw_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_result jsonb;
begin
  if p_raw_token is null or length(p_raw_token) < 24 then
    return null;
  end if;

  v_hash := encode(digest(p_raw_token, 'sha256'), 'hex');

  select jsonb_build_object(
    'brief_version_id', b.id,
    'project_id', b.project_id,
    'project_title', p.title,
    'version_number', b.version_number,
    'summary', b.summary,
    'content', b.content,
    'deliverables', b.deliverables,
    'acceptance_criteria', b.acceptance_criteria,
    'status', b.status,
    'is_locked', b.is_locked,
    'locked_at', b.locked_at,
    'expires_at', t.expires_at
  )
  into v_result
  from public.brief_access_tokens t
  join public.brief_versions b on b.id = t.brief_version_id
  join public.projects p on p.id = b.project_id
  where t.token_hash = v_hash
    and t.revoked_at is null
    and t.expires_at > timezone('utc', now());

  return v_result;
end;
$$;

revoke all on function public.get_brief_by_token(text) from public;
grant execute on function public.get_brief_by_token(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Secure RPC: Client approves or requests changes (enforces immutable ScopeLock)
-- ---------------------------------------------------------------------------
create or replace function public.submit_brief_decision(
  p_raw_token text,
  p_approver_name text,
  p_approver_email text,
  p_decision public.approval_decision,
  p_comments text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_token public.brief_access_tokens%rowtype;
  v_brief public.brief_versions%rowtype;
  v_approval_id uuid;
  v_notif_type public.notification_type;
  v_notif_title text;
begin
  if p_raw_token is null or length(p_raw_token) < 24 then
    raise exception 'Invalid brief review token' using errcode = '28000';
  end if;

  v_hash := encode(digest(p_raw_token, 'sha256'), 'hex');

  select * into v_token
  from public.brief_access_tokens
  where token_hash = v_hash
    and revoked_at is null
    and expires_at > timezone('utc', now())
  for update;

  if not found then
    raise exception 'Brief review link is invalid, expired, or revoked' using errcode = '28000';
  end if;

  select * into v_brief
  from public.brief_versions
  where id = v_token.brief_version_id
  for update;

  if not found then
    raise exception 'Brief version not found' using errcode = 'P0002';
  end if;

  insert into public.client_approvals (
    project_id,
    brief_version_id,
    owner_id,
    approver_name,
    approver_email,
    decision,
    comments
  )
  values (
    v_brief.project_id,
    v_brief.id,
    v_brief.owner_id,
    trim(p_approver_name),
    trim(p_approver_email),
    p_decision,
    coalesce(trim(p_comments), '')
  )
  returning id into v_approval_id;

  if p_decision = 'approved' then
    update public.brief_versions
    set status = 'approved',
        is_locked = true,
        locked_at = timezone('utc', now())
    where id = v_brief.id;

    update public.projects
    set status = 'approved_locked'
    where id = v_brief.project_id;

    v_notif_type := 'brief_approved';
    v_notif_title := 'Project brief approved & locked (v' || v_brief.version_number || ')';
  else
    update public.projects
    set status = 'in_review'
    where id = v_brief.project_id;

    v_notif_type := 'changes_requested';
    v_notif_title := 'Changes requested on brief v' || v_brief.version_number;
  end if;

  update public.brief_access_tokens
  set use_count = use_count + 1,
      last_used_at = timezone('utc', now())
  where id = v_token.id;

  insert into public.notifications (owner_id, project_id, type, title, message)
  values (
    v_brief.owner_id,
    v_brief.project_id,
    v_notif_type,
    v_notif_title,
    trim(p_approver_name) || ' (' || trim(p_approver_email) || ') submitted a brief decision.'
  );

  return jsonb_build_object(
    'approval_id', v_approval_id,
    'decision', p_decision,
    'is_locked', (p_decision = 'approved')
  );
end;
$$;

revoke all on function public.submit_brief_decision(text, text, text, public.approval_decision, text) from public;
grant execute on function public.submit_brief_decision(text, text, text, public.approval_decision, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable Supabase Realtime for live client responses & notifications
-- ---------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.questionnaire_responses;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.brief_versions;
exception when duplicate_object then null; end $$;
