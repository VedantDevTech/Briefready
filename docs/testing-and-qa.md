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

## 4. Honest Limitations & Unfinished Live Integrations

- **No live Supabase, Gemini, Resend/Brevo, or Vercel credentials** are provisioned in this workspace. Consequently:
  - End-to-end backend tests mock Supabase HTTP responses and Gemini API responses inside `pytest` to verify application logic, validation, and security boundaries deterministically.
  - Live deployment to Vercel / Render / Supabase has **not** been executed in this environment; deployment configs (`frontend/vercel.json`, `backend/render.yaml`, `backend/Procfile`, `supabase/config.toml`) are ready for deployment once credentials are supplied.
- **In-memory rate limiter**: `SlidingWindowRateLimiter` works cleanly for a single FastAPI worker; multi-replica production deployments should back it with Redis or Supabase/Upstash.
- **Client-side bundle warning**: Vite reports a chunk-size advisory (`> 500 kB` minified) due to `@supabase/supabase-js` and icons bundled together; route-level code splitting with `React.lazy` is a recommended future optimization.
- **Visual questionnaire builder**: Developers can edit titles, descriptions, status, required flags, and labels in Phase 4; drag-and-drop question reordering and conditional-rule UI editing are planned enhancements.

## 5. Future Roadmap

1. Route-level code splitting and Redis-backed distributed rate limiting.
2. Live Playwright browser E2E suite executed against a staging Supabase project.
3. PDF export for approved briefs alongside Markdown export.
4. Direct one-click mapping of submitted client answers into a draft brief version.
5. Drag-and-drop conditional rule editor inside `QuestionnairesPage`.

## 6. AI-Assisted Development & Reused Components Disclosure

- **AI-assisted development**: This prototype (monorepo scaffolding, React/TypeScript UI components, FastAPI routes, Pydantic schemas, SQL migrations, custom Python validation rules, and pytest suite) was designed and implemented with AI coding assistance under developer direction.
- **Open-source libraries reused**: React, Vite, TypeScript, Tailwind CSS, `lucide-react`, `react-router-dom`, `react-hook-form`, `zod`, `@supabase/supabase-js`, `class-variance-authority`, `clsx`, `tailwind-merge`, FastAPI, Pydantic, `pydantic-settings`, Uvicorn, `httpx`, and `pytest`.
- **Illustrative data**: Only the marketing landing page preview (`frontend/src/lib/illustrative-data.ts`) contains illustrative sample data, explicitly labeled in the UI.
