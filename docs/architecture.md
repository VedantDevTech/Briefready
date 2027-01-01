# BriefReady — Architecture & API Reference

## System Overview

```text
Browser (React + Vite + TS)
  ├── Supabase Auth + Anon Key (RLS enforced directly in PostgreSQL)
  ├── Supabase Realtime (notifications, questionnaire_responses, brief_versions)
  └── FastAPI Backend (bearer JWT verified on private routes)
        ├── Google Gemini API (structured requirement & questionnaire extraction)
        ├── Custom Python Validators (EvidenceTrace, ScopeGuard, ConflictDetect, Clarity Priority, Readiness Score)
        ├── ScopeDiff Engine (version-to-version structured diff)
        └── Modular Email Service (Resend / Brevo, server-side only)
```

## Security & Responsible AI Model

1. **RLS everywhere**: All 10 tables in `public` enable Row-Level Security enforcing `auth.uid() = owner_id` (or `user_id`).
2. **Hashed expiring tokens**: Questionnaire and brief review tokens are generated with `secrets.token_urlsafe(32)`, returned once in plaintext, and stored exclusively as SHA-256 hex digests validated inside `SECURITY DEFINER` RPCs.
3. **Public intake protection**: `/api/public/p/{username}` returns only published non-sensitive fields (`is_public = true`). `/api/public/p/{username}/enquiries` applies Pydantic validation, honeypot spam filtering, and per-IP sliding-window rate limiting (`5` requests / `5 min`).
4. **Prompt-injection defense**: Client messages are wrapped in `<client_message>` tags, treated strictly as untrusted data, scanned for injection patterns without mutation, and never allowed to alter schema or invent requirements.
5. **Truthful failure modes**: Missing `SUPABASE_*` or `GEMINI_API_KEY` return `503 Service Unavailable`. Missing email keys return `status: "not_configured"`. No fake AI output, logins, database rows, or email sends are ever simulated.

## API Endpoint Index

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Readiness check |
| `GET` | `/api/dashboard/stats` | Bearer JWT | Live aggregated workspace stats |
| `GET/POST` | `/api/projects` | Bearer JWT | List / create owned projects |
| `GET/PATCH/DELETE` | `/api/projects/{project_id}` | Bearer JWT | Read / update status / delete project |
| `GET/PUT` | `/api/profile/me` | Bearer JWT | Manage developer profile |
| `GET` | `/api/public/p/{username}` | Public | Published developer profile |
| `POST` | `/api/public/p/{username}/enquiries` | Public (rate-limited) | Submit unauthenticated client enquiry |
| `POST` | `/api/analysis/extract` | Bearer JWT | Gemini requirement extraction + validators |
| `POST` | `/api/questionnaires/generate` | Bearer JWT | Generate adaptive questionnaire JSON |
| `GET/PUT` | `/api/questionnaires`, `/{id}` | Bearer JWT | List / edit questionnaires |
| `POST` | `/api/projects/{pid}/questionnaires/{qid}/tokens` | Bearer JWT | Mint expiring SHA-256 questionnaire link |
| `GET` | `/api/public/questionnaires/{raw_token}` | Public (token) | Resolve active questionnaire |
| `POST` | `/api/public/questionnaires/{raw_token}/submit` | Public (token) | Submit answers preserving provenance |
| `GET` | `/api/responses` | Bearer JWT | List client questionnaire responses |
| `GET/POST` | `/api/projects/{pid}/briefs` | Bearer JWT | List / create draft brief versions |
| `PUT` | `/api/projects/{pid}/briefs/{bid}` | Bearer JWT | Edit unlocked draft (`409` if ScopeLocked) |
| `GET` | `/api/projects/{pid}/briefs/diff` | Bearer JWT | Structured ScopeDiff between versions |
| `POST` | `/api/projects/{pid}/briefs/{bid}/tokens` | Bearer JWT | Mint expiring brief review link |
| `GET` | `/api/public/briefs/{raw_token}` | Public (token) | Resolve brief review link |
| `POST` | `/api/public/briefs/{raw_token}/decision` | Public (token) | Approve (ScopeLock) or request changes |
| `GET` | `/api/notifications` | Bearer JWT | List notifications |
| `PATCH` | `/api/notifications/{id}/read` | Bearer JWT | Mark notification read |
| `POST` | `/api/notifications/email` | Bearer JWT | Send email via Resend or Brevo |

## Core Innovations

- **EvidenceTrace**: Verifies exact and whitespace-normalized substring matches with `start_char` / `end_char` spans rendered as clickable highlights.
- **ScopeGuard**: Evaluates semantic support and downgrades speculative claims, unmentioned technologies, and unbacked numeric figures even when quotes exist.
- **Clarity Priority Engine**: Deterministically orders clarification questions using blocker impact and weighted requirement categories.
- **ScopeLock & ScopeDiff**: Immutable approved brief versions (`409 Conflict` on mutation) plus version-to-version change detection flagging review impacts without inventing estimates.
