-- BriefReady: Idempotent Client-Initiated AI Intake & Automatic Brief Sync RPC
-- Prevents duplicate project submissions and atomically stores:
--   project -> requirement_findings -> questionnaire -> questionnaire_response -> draft brief v1 -> notification

alter table public.projects
  add column if not exists idempotency_key text;

create unique index if not exists idx_projects_idempotency_key
  on public.projects (idempotency_key)
  where idempotency_key is not null;

create or replace function public.complete_public_ai_intake(
  p_handle text,
  p_idempotency_key text,
  p_client_name text,
  p_client_email text,
  p_project_title text,
  p_original_message text,
  p_readiness_score integer,
  p_findings jsonb,
  p_questionnaire_title text,
  p_questionnaire_description text,
  p_questions jsonb,
  p_answers jsonb,
  p_brief_summary text,
  p_brief_content jsonb,
  p_brief_deliverables jsonb,
  p_brief_acceptance_criteria jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_owner_id uuid;
  v_existing_project_id uuid;
  v_project_id uuid;
  v_questionnaire_id uuid;
  v_response_id uuid;
  v_brief_id uuid;
  v_finding jsonb;
begin
  -- Verify published developer profile
  select user_id into v_owner_id
  from public.profiles
  where handle = lower(trim(p_handle))
    and is_public = true;

  if not found then
    raise exception 'Public developer profile not found' using errcode = 'P0002';
  end if;

  -- Idempotency check to prevent duplicate submissions
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) >= 8 then
    select id into v_existing_project_id
    from public.projects
    where idempotency_key = trim(p_idempotency_key);

    if found then
      return jsonb_build_object(
        'project_id', v_existing_project_id,
        'duplicate', true
      );
    end if;
  end if;

  -- 1. Create project under developer account
  insert into public.projects (
    owner_id,
    title,
    client_name,
    client_email,
    source_channel,
    original_message,
    status,
    readiness_score,
    idempotency_key
  )
  values (
    v_owner_id,
    trim(p_project_title),
    trim(p_client_name),
    nullif(trim(coalesce(p_client_email, '')), ''),
    'public_profile',
    p_original_message,
    'in_review',
    p_readiness_score,
    nullif(trim(coalesce(p_idempotency_key, '')), '')
  )
  returning id into v_project_id;

  -- 2. Store validated requirement findings
  if p_findings is not null and jsonb_typeof(p_findings) = 'array' then
    for v_finding in select * from jsonb_array_elements(p_findings)
    loop
      insert into public.requirement_findings (
        project_id,
        owner_id,
        category,
        statement,
        status,
        provenance,
        evidence,
        to_be_confirmed,
        rationale
      )
      values (
        v_project_id,
        v_owner_id,
        coalesce(v_finding ->> 'category', 'General'),
        coalesce(v_finding ->> 'statement', ''),
        (coalesce(v_finding ->> 'status', 'unclear'))::public.requirement_status,
        (coalesce(v_finding ->> 'provenance', 'ai_suggestion'))::public.requirement_provenance,
        coalesce(v_finding -> 'evidence', '[]'::jsonb),
        coalesce((v_finding ->> 'to_be_confirmed')::boolean, true),
        v_finding ->> 'rationale'
      );
    end loop;
  end if;

  -- 3. Store generated questionnaire
  insert into public.questionnaires (
    project_id,
    owner_id,
    title,
    description,
    questions,
    status
  )
  values (
    v_project_id,
    v_owner_id,
    coalesce(nullif(trim(p_questionnaire_title), ''), 'Client Intake Questionnaire'),
    coalesce(p_questionnaire_description, ''),
    coalesce(p_questions, '[]'::jsonb),
    'closed'
  )
  returning id into v_questionnaire_id;

  -- 4. Store client answers preserving provenance & unanswered/skipped metadata
  insert into public.questionnaire_responses (
    questionnaire_id,
    project_id,
    owner_id,
    respondent_name,
    respondent_email,
    answers
  )
  values (
    v_questionnaire_id,
    v_project_id,
    v_owner_id,
    trim(p_client_name),
    nullif(trim(coalesce(p_client_email, '')), ''),
    coalesce(p_answers, '{}'::jsonb)
  )
  returning id into v_response_id;

  -- 5. Store auto-reconciled draft brief v1 (never locked!)
  insert into public.brief_versions (
    project_id,
    owner_id,
    version_number,
    summary,
    content,
    deliverables,
    acceptance_criteria,
    status,
    is_locked
  )
  values (
    v_project_id,
    v_owner_id,
    1,
    coalesce(p_brief_summary, ''),
    coalesce(p_brief_content, '{}'::jsonb),
    coalesce(p_brief_deliverables, '[]'::jsonb),
    coalesce(p_brief_acceptance_criteria, '[]'::jsonb),
    'draft',
    false
  )
  returning id into v_brief_id;

  -- 6. In-app notification for developer
  insert into public.notifications (owner_id, project_id, type, title, message)
  values (
    v_owner_id,
    v_project_id,
    'enquiry_received',
    'New AI-clarified client enquiry',
    trim(p_client_name) || ' submitted "' || trim(p_project_title) || '" with questionnaire answers and a synced draft brief.'
  );

  return jsonb_build_object(
    'project_id', v_project_id,
    'questionnaire_id', v_questionnaire_id,
    'response_id', v_response_id,
    'brief_id', v_brief_id,
    'duplicate', false
  );
end;
$$;

revoke all on function public.complete_public_ai_intake(
  text, text, text, text, text, text, integer, jsonb, text, text, jsonb, jsonb, text, jsonb, jsonb, jsonb
) from public;
grant execute on function public.complete_public_ai_intake(
  text, text, text, text, text, text, integer, jsonb, text, text, jsonb, jsonb, text, jsonb, jsonb, jsonb
) to anon, authenticated;
