# BriefReady — Testing, QA, Limitations & Disclosures

## 1. Automated Verification Status

All automated checks were executed locally in this environment (Python 3.15.2 / `backend/.venv`, Node 24.22.3):

- **Backend test suite (`pytest -v`)**: Verifies health check, auth enforcement (`401`), unconfigured fail-closed checks (`503`), project CRUD & ownership isolation (`404`), dashboard aggregation, SHA-256-only expiring tokens, EvidenceTrace exact/normalized/multilingual matching, ScopeGuard semantic downgrades, ConflictDetect rules, Clarity Priority Engine ordering, prompt-injection flagging, malformed Gemini JSON (`502`), adaptive questionnaire sanitization & visual styles, public profile field projection, honeypot spam rejection, per-IP rate limiting (`429`), ScopeLock immutability (`409`), ScopeDiff change detection without estimates, truthful email delivery states (`not_configured`), and both end-to-end entry point flows (`test_e2e_workflows.py`).
- **Frontend verification**: `npm.cmd run typecheck` (`tsc --noEmit`) and `npm.cmd run build` (`tsc -b && vite build`).
- **Secret audit**: Confirmed zero references to `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, or `BREVO_API_KEY` inside `frontend/src/`. `illustrative-data.ts` is imported exclusively by the marketing landing page `WorkspacePreview.tsx`, which explicitly displays an **Illustrative sample** badge.

## 2. Security Audit Checklist

- [x] Row-Level Security enabled on all 10 tables in `supabase/migrations/`.
- [x] Cross-table ownership checks on `requirement_findings`, `questionnaires`, `questionnaire_access_tokens`, `brief_versions`, and `brief_access_tokens`.
- [x] Expiring questionnaire and brief tokens stored exclusively as SHA-256 hex digests.
- [x] Public profile endpoint exposes only `is_public = true` non-sensitive columns.
- [x] Public client enquiry endpoint enforces Pydantic validation, honeypot filtering, and sliding-window rate limiting.
- [x] Locked approved brief versions cannot be edited or deleted (`409 Conflict` + RLS policy `is_locked = false`).
- [x] Prompt-injection patterns detected and untrusted messages wrapped inside `<client_message>` delimiters.

## 3. Accessibility & Responsive Design Review

- Responsive layouts across landing page, collapsible desktop sidebar, mobile drawer, public profile `/p/:username`, public questionnaire `/q/:token`, and brief review `/brief/:briefId`.
- Consistent keyboard focus rings (`:focus-visible`), semantic landmarks (`header`, `nav`, `main`, `footer`), `aria-label` attributes on icon-only controls, `role="alert"` on error banners, and `aria-pressed` on Visual Preference Selector cards.

## 4. Live External Service Verification Results

Executed against the locally configured `.env` files (without printing or committing any secrets):

- **Google Gemini API (`gemini-3.5-flash-lite`)**: **LIVE & VERIFIED**
  - Fixed two real integration issues caught during live testing:
    1. `gemini-2.5-flash` returned HTTP `404` ("no longer available to new users") → updated default model to `gemini-3.5-flash-lite` across `config.py`, `gemini_service.py`, `questionnaire_service.py`, `.env.example`, and `render.yaml`.
    2. Gemini emitted plain string arrays inside questionnaire `options` instead of `{value, label, description}` objects → tightened the prompt schema in `questionnaire_generation.py` and added a defensive normalizer in `questionnaire_service.py`.
    3. Upstream HTTP `503` (temporary model overload) now maps to HTTP `503` with a clear retry message.
  - **Live vague request test**: `confirmed=3`, `unclear=2`, `missing=5`, `verified_quotes=10`, `unverified_rejected=0`, `top_q=Budget`, `readiness=27/100 (not_ready)`, `blockers=5`.
  - **Live contradiction + prompt-injection test**: `injection_signals=2`, `contradictions=3` (`rule_conflicts_added=2`), `readiness=2/100` (injected instruction ignored), `blockers=6`.
  - **Live questionnaire generation test**: generated `Dental Clinic Website Questionnaire` (`5` questions: `budget`, `date`, `textarea`, `visual_preference`, `comments`), `has_visual_pref=True`.
- **Resend API (`onboarding@resend.dev`)**: **KEY VERIFIED (`HTTP 200` on `GET /domains`)**
  - No custom sending domain verified yet (`data: []`); Resend's sandbox sender can only deliver to the account owner's email until a custom domain is verified.
- **Supabase Auth / PostgreSQL / RLS / Realtime (`fjthdyhttlzyzdjavcls.supabase.co`)**: **LIVE & END-TO-END VERIFIED**
  - All 4 SQL migrations applied cleanly; all 10 tables (`profiles`, `projects`, `requirement_findings`, `questionnaires`, `questionnaire_access_tokens`, `questionnaire_responses`, `brief_versions`, `brief_access_tokens`, `client_approvals`, `notifications`) and token RPCs (`get_questionnaire_by_token`, `get_brief_by_token`, `submit_questionnaire_response`, `submit_brief_decision`, `submit_public_enquiry`) verified live (`200 OK`, anonymous RLS returns `0` rows, short tokens return `null`).
  - **Live Workflow A (Developer-initiated)** — **PASSED** (temporary test users deleted cleanly after run):
    - Registration, GoTrue login, auto-created profile (`on_auth_user_created`), publish profile, project creation, cross-account RLS isolation (`404`).
    - Live Gemini analysis persisted to Supabase (`readiness=40`).
    - Live Gemini adaptive questionnaire generation (`7` questions, activated & shared via SHA-256 expiring link).
    - Unauthenticated client submission stored response & exhausted single-use token (subsequent fetch returned `404`).
    - `sync-from-responses` created brief draft v1 preserving `6` unresolved items as `To be confirmed`.
    - Client approved brief via expiring token → **ScopeLock** locked v1 (`PUT` overwrite rejected with `409 Conflict`).
    - Created brief v2 → **ScopeDiff** detected `4` changes and `3` developer review flags; `2` in-app notifications created automatically.
  - **Live Workflow B (Client-initiated)** — **PASSED**:
    - Unauthenticated `/api/public/p/{handle}` exposed only non-sensitive fields (`user_id` absent).
    - Unauthenticated enquiry saved under the published developer account; live dashboard stats reported `total_projects=2`, `unread_notifs=3`, `responses=1`.
- **Reliability fix applied**: Added exponential-style retry backoff (up to 2 retries on transient HTTP `503` / timeout) to both `gemini_service.py` and `questionnaire_service.py`.

## 5. Live Microsoft Azure Deployment Results

- **Subscription**: `Azure for Students` (allowed policy region: `eastasia`).
- **Resource Group**: `briefready-rg`.
- **Frontend — Azure Static Web Apps (`Free` SKU, East Asia)**:
  - URL: `https://kind-cliff-0e3ccf800.3.azurestaticapps.net`
  - Verified direct SPA fallback `HTTP 200` on `/`, `/signin`, `/signup`, `/app`, `/p/alex-dev`, `/q/sample`, and `/brief/sample`.
- **Backend — Azure App Service (`Linux F1 Free`, Python 3.12, East Asia)**:
  - URL: `https://briefready-api-vd.azurewebsites.net`
  - Startup command: `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`
  - `HTTPS Only` enabled; secrets stored strictly in Azure App Service Application Settings.
  - Verified `GET /api/health` → `200 OK` with `Access-Control-Allow-Origin: https://kind-cliff-0e3ccf800.3.azurestaticapps.net`.
- **Estimated Azure cost**: **\$0.00 / month** (Free SKUs only; no paid resources created).
- **Brief reconciliation fixes verified**: `pytest -v` → **`37 passed in 4.64s`** (never promotes ambiguous raw messages into confirmed scope; keeps undecided/conflicting answers unresolved; reconciles explicitly answered categories).

## 6. Remaining Manual Setup & Known Limitations

- Add `https://kind-cliff-0e3ccf800.3.azurestaticapps.net` to **Supabase Dashboard → Authentication → URL Configuration** (`Site URL` and `Redirect URLs`).
- Populate GitHub Actions secrets (`AZURE_STATIC_WEB_APPS_API_TOKEN`, `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `AZURE_WEBAPP_PUBLISH_PROFILE`) and repo variable `AZURE_WEBAPP_NAME=briefready-api-vd` so future pushes auto-deploy via `.github/workflows/`.
- Resend custom sending domain is not yet verified (`onboarding@resend.dev` sends only to the account owner's email).
- F1 Linux free tier sleeps after inactivity (expect occasional cold starts on the first backend request).
- **In-memory rate limiter**: `SlidingWindowRateLimiter` works cleanly for a single worker; multi-replica production deployments should use Redis.
- **Client-side bundle warning**: Vite reports a chunk-size advisory (`> 500 kB` minified); route-level `React.lazy` code splitting is a recommended optimization.

## 6. Future Roadmap

1. Route-level code splitting and Redis-backed distributed rate limiting.
2. Live Playwright browser E2E suite executed against a staging Supabase project.
3. PDF export for approved briefs alongside Markdown export.
4. Drag-and-drop conditional rule editor inside `QuestionnairesPage`.

## 7. AI-Assisted Development & Reused Components Disclosure

- **AI-assisted development**: This prototype (monorepo scaffolding, React/TypeScript UI components, FastAPI routes, Pydantic schemas, SQL migrations, custom Python validation rules, and pytest suite) was designed and implemented with AI coding assistance under developer direction.
- **Open-source libraries reused**: React, Vite, TypeScript, Tailwind CSS, `lucide-react`, `react-router-dom`, `react-hook-form`, `zod`, `@supabase/supabase-js`, `class-variance-authority`, `clsx`, `tailwind-merge`, FastAPI, Pydantic, `pydantic-settings`, Uvicorn, `httpx`, and `pytest`.
- **Illustrative data**: Only the marketing landing page preview (`frontend/src/lib/illustrative-data.ts`) contains illustrative sample data, explicitly labeled in the UI.


## 8. Post-Migration `000007` Live Production Verification

- **Supabase RLS (`guest_demo_questionnaires`, `guest_demo_responses`, `prune_expired_guest_demo_records`)**:
  - `anon` GET on both tables and POST on RPC → **`401` (`42501 permission denied`)**.
  - `service_role` GET on both tables → **`200 []`**; RPC → **`200 0`**.
- **Live Guest Demo & Backend Restart Survival**:
  - `GET https://briefready-api-vd.azurewebsites.net/api/health` → **`200`** (`Access-Control-Allow-Origin: https://briefready.vedantai.me`).
  - `POST /api/demo/analyse` (contradictory prompt) → **`200`** (`confirmed: 9`, `conflicts: 4`, `readiness: 37`).
  - `POST /api/demo/questionnaire` → **`200`** (`questions: 5`, `visual_pref: True`).
  - `POST /api/demo/questionnaire/share` → **`201`** (`storage_mode: "supabase"`, 24h expiry).
  - Executed real **`az webapp restart --resource-group briefready-rg --name briefready-api-vd`**.
  - **Post-restart** `GET /api/demo/q/:token` → **`200`** (`questions: 8`) — link survived restart!
  - Two independent client submissions (`POST /api/demo/q/:token/submit`) → **`201`**, **`201`**.
  - Wrong `X-Demo-Owner-Secret` on `/responses` and `/sync-brief` → **`403`**, **`403`**.
  - Repeated `POST /api/demo/q/:token/sync-brief` → **`200`**, **`200`**, **`idempotent (b1 == b2): True`**, undecided & unanswered items flagged as unresolved.
  - Temporary QA row cleaned up (`DELETE` → **`204`**).
- **Live Frontend SPA Routes (`https://briefready.vedantai.me`)**: `/`, `/demo`, `/demo/q/sample`, `/signin`, `/signup`, `/app` all returned **`200`**.
- **Automated Local Suites**: Backend `pytest -v` → **`46 passed, 1 warning in 2.45s`**; Frontend `tsc --noEmit` & `vite build` → passed.
