-- BriefReady Security Hardening Migration
-- Restricts privileged atomic intake RPC execution strictly to service_role (backend calls only)
-- so anonymous/public clients cannot bypass HMAC signature verification or forge findings/scores.

revoke execute on function public.complete_public_ai_intake(
  text, text, text, text, text, text, integer, jsonb, text, text, jsonb, jsonb, text, jsonb, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.complete_public_ai_intake(
  text, text, text, text, text, text, integer, jsonb, text, text, jsonb, jsonb, text, jsonb, jsonb, jsonb
) to service_role;
