-- BriefReady Phase 2: Row-Level Security (RLS) & Secure Expiring Token RPCs
-- Enforces strict developer ownership on every private table.
-- Anonymous/public access is limited to:
--   1. Reading public developer profiles (is_public = true)
--   2. Resolving/submitting a questionnaire strictly via a valid, unexpired,
--      non-revoked SHA-256-hashed access token.

-- ---------------------------------------------------------------------------
-- Enable RLS on ALL tables
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.requirement_findings enable row level security;
alter table public.questionnaires enable row level security;
alter table public.questionnaire_access_tokens enable row level security;
alter table public.questionnaire_responses enable row level security;
alter table public.brief_versions enable row level security;
alter table public.client_approvals enable row level security;
alter table public.notifications enable row level security;

-- ---------------------------------------------------------------------------
-- 1. profiles policies
-- ---------------------------------------------------------------------------
drop policy if exists "profiles_select_public_or_own" on public.profiles;
create policy "profiles_select_public_or_own"
  on public.profiles for select
  using (is_public = true or auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2. projects policies (strict owner-only)
-- ---------------------------------------------------------------------------
drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
  on public.projects for select
  using (auth.uid() = owner_id);

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
  on public.projects for insert
  with check (auth.uid() = owner_id);

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
  on public.projects for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
  on public.projects for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 3. requirement_findings policies (owner + project ownership check)
-- ---------------------------------------------------------------------------
drop policy if exists "findings_select_own" on public.requirement_findings;
create policy "findings_select_own"
  on public.requirement_findings for select
  using (auth.uid() = owner_id);

drop policy if exists "findings_insert_own" on public.requirement_findings;
create policy "findings_insert_own"
  on public.requirement_findings for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "findings_update_own" on public.requirement_findings;
create policy "findings_update_own"
  on public.requirement_findings for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "findings_delete_own" on public.requirement_findings;
create policy "findings_delete_own"
  on public.requirement_findings for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 4. questionnaires policies
-- ---------------------------------------------------------------------------
drop policy if exists "questionnaires_select_own" on public.questionnaires;
create policy "questionnaires_select_own"
  on public.questionnaires for select
  using (auth.uid() = owner_id);

drop policy if exists "questionnaires_insert_own" on public.questionnaires;
create policy "questionnaires_insert_own"
  on public.questionnaires for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "questionnaires_update_own" on public.questionnaires;
create policy "questionnaires_update_own"
  on public.questionnaires for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "questionnaires_delete_own" on public.questionnaires;
create policy "questionnaires_delete_own"
  on public.questionnaires for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 5. questionnaire_access_tokens policies (owner-only management)
-- ---------------------------------------------------------------------------
drop policy if exists "q_tokens_select_own" on public.questionnaire_access_tokens;
create policy "q_tokens_select_own"
  on public.questionnaire_access_tokens for select
  using (auth.uid() = owner_id);

drop policy if exists "q_tokens_insert_own" on public.questionnaire_access_tokens;
create policy "q_tokens_insert_own"
  on public.questionnaire_access_tokens for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.questionnaires q
      where q.id = questionnaire_id and q.project_id = project_id and q.owner_id = auth.uid()
    )
  );

drop policy if exists "q_tokens_update_own" on public.questionnaire_access_tokens;
create policy "q_tokens_update_own"
  on public.questionnaire_access_tokens for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "q_tokens_delete_own" on public.questionnaire_access_tokens;
create policy "q_tokens_delete_own"
  on public.questionnaire_access_tokens for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 6. questionnaire_responses policies (owner reads/manages; clients submit via RPC)
-- ---------------------------------------------------------------------------
drop policy if exists "q_responses_select_own" on public.questionnaire_responses;
create policy "q_responses_select_own"
  on public.questionnaire_responses for select
  using (auth.uid() = owner_id);

drop policy if exists "q_responses_delete_own" on public.questionnaire_responses;
create policy "q_responses_delete_own"
  on public.questionnaire_responses for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 7. brief_versions policies (prevent editing locked versions)
-- ---------------------------------------------------------------------------
drop policy if exists "brief_versions_select_own" on public.brief_versions;
create policy "brief_versions_select_own"
  on public.brief_versions for select
  using (auth.uid() = owner_id);

drop policy if exists "brief_versions_insert_own" on public.brief_versions;
create policy "brief_versions_insert_own"
  on public.brief_versions for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "brief_versions_update_own_unlocked" on public.brief_versions;
create policy "brief_versions_update_own_unlocked"
  on public.brief_versions for update
  using (auth.uid() = owner_id and is_locked = false)
  with check (auth.uid() = owner_id);

drop policy if exists "brief_versions_delete_own_unlocked" on public.brief_versions;
create policy "brief_versions_delete_own_unlocked"
  on public.brief_versions for delete
  using (auth.uid() = owner_id and is_locked = false);

-- ---------------------------------------------------------------------------
-- 8. client_approvals policies (owner reads; immutable approval records)
-- ---------------------------------------------------------------------------
drop policy if exists "client_approvals_select_own" on public.client_approvals;
create policy "client_approvals_select_own"
  on public.client_approvals for select
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 9. notifications policies (owner-only)
-- ---------------------------------------------------------------------------
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  using (auth.uid() = owner_id);

drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own"
  on public.notifications for insert
  with check (auth.uid() = owner_id);

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own"
  on public.notifications for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- Secure RPC: Validate expiring questionnaire access token (hash lookup only)
-- Never leaks owner_id, private project notes, or other questionnaires.
-- ---------------------------------------------------------------------------
create or replace function public.get_questionnaire_by_token(p_raw_token text)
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
    'questionnaire_id', q.id,
    'title', q.title,
    'description', q.description,
    'questions', q.questions,
    'status', q.status,
    'expires_at', t.expires_at
  )
  into v_result
  from public.questionnaire_access_tokens t
  join public.questionnaires q on q.id = t.questionnaire_id
  where t.token_hash = v_hash
    and t.revoked_at is null
    and t.expires_at > timezone('utc', now())
    and t.use_count < t.max_uses
    and q.status = 'active';

  return v_result;
end;
$$;

revoke all on function public.get_questionnaire_by_token(text) from public;
grant execute on function public.get_questionnaire_by_token(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Secure RPC: Submit response using valid expiring token (atomic use_count increment)
-- ---------------------------------------------------------------------------
create or replace function public.submit_questionnaire_response(
  p_raw_token text,
  p_respondent_name text,
  p_respondent_email text,
  p_answers jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_token public.questionnaire_access_tokens%rowtype;
  v_response_id uuid;
begin
  if p_raw_token is null or length(p_raw_token) < 24 then
    raise exception 'Invalid questionnaire token' using errcode = '28000';
  end if;

  v_hash := encode(digest(p_raw_token, 'sha256'), 'hex');

  select t.*
  into v_token
  from public.questionnaire_access_tokens t
  join public.questionnaires q on q.id = t.questionnaire_id
  where t.token_hash = v_hash
    and t.revoked_at is null
    and t.expires_at > timezone('utc', now())
    and t.use_count < t.max_uses
    and q.status = 'active'
  for update;

  if not found then
    raise exception 'Questionnaire token is invalid, expired, revoked, or exhausted' using errcode = '28000';
  end if;

  insert into public.questionnaire_responses (
    questionnaire_id,
    project_id,
    owner_id,
    token_id,
    respondent_name,
    respondent_email,
    answers
  )
  values (
    v_token.questionnaire_id,
    v_token.project_id,
    v_token.owner_id,
    v_token.id,
    coalesce(trim(p_respondent_name), ''),
    nullif(trim(coalesce(p_respondent_email, '')), ''),
    coalesce(p_answers, '{}'::jsonb)
  )
  returning id into v_response_id;

  update public.questionnaire_access_tokens
  set use_count = use_count + 1,
      last_used_at = timezone('utc', now())
  where id = v_token.id;

  insert into public.notifications (owner_id, project_id, type, title, message)
  values (
    v_token.owner_id,
    v_token.project_id,
    'questionnaire_completed',
    'Client questionnaire submitted',
    coalesce(nullif(trim(p_respondent_name), ''), 'A client') || ' submitted a clarification response.'
  );

  return v_response_id;
end;
$$;

revoke all on function public.submit_questionnaire_response(text, text, text, jsonb) from public;
grant execute on function public.submit_questionnaire_response(text, text, text, jsonb) to anon, authenticated;
