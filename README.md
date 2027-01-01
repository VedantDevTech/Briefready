# BriefReady

An AI-powered client intake, requirement engineering, and project scope finalisation platform for freelancers, developers, digital agencies, and small development teams.

BriefReady turns vague client messages into evidence-backed, collaboratively clarified, and client-approved project briefs before development begins. It is **not** a freelancing marketplace, directory, bidding platform, or payment processor.

---

## Core Capabilities Implemented

- **Two Entry Points**:
  1. **Developer-initiated**: Paste a raw client message → Gemini requirement analysis (`EvidenceTrace`, `ScopeGuard`, `ConflictDetect`, `Clarity Priority Engine`, Readiness Score) → adaptive questionnaire → expiring client link → synchronised responses → editable brief → client approval & `ScopeLock`.
  2. **Client-initiated**: Permanent public developer profile (`/p/:username`) with **Contact Developer** (external channel) and **Submit Project Requirements** (no registration required, rate-limited, honeypot-protected) saving directly to the developer's workspace.
- **Auth & Persistence (Supabase PostgreSQL + RLS)**: Email/password registration, login, logout, protected `/app/*` routes, strict row-level ownership checks, live dashboard metrics, and Realtime subscriptions.
- **AI Requirement Intelligence (FastAPI + Gemini + Custom Python Validators)**:
  - `EvidenceTrace`: exact & normalized source quotation verification with clickable highlights.
  - `ScopeGuard`: semantic support validation downgrading speculative or ungrounded claims even when a quote matches.
  - `ConflictDetect`: deterministic contradiction rules merged with AI findings.
  - `Clarity Priority Engine`: weighted ranking of clarification questions by blocker impact.
  - Transparent category-weighted Readiness Score with explicit non-guarantee disclaimer.
  - Multilingual verbatim quote preservation and prompt-injection detection.
- **Adaptive Smart Questionnaires**: 13 input types (`dropdown`, `multi_select`, `checkbox`, `radio`, `text`, `textarea`, `number`, `budget`, `date`, `color`, `visual_preference`, `reference_url`, `comments`), live conditional visibility rules, **Visual Preference Selector** (minimalist, luxury, corporate, creative, dark, elegant), progress bar, review-before-submit, and SHA-256 expiring links.
- **Project Brief Finalisation**: Editable brief versions, interactive deliverables checklist, copy/export Markdown, **ScopeLock** (immutable approved versions; edits require new drafts), **ScopeDiff** (added/removed/modified comparison with review flags and zero invented estimates), and modular Resend/Brevo email notification service with truthful delivery states.

---

## Project Structure

```text
BriefReady/
├── frontend/                  # React 18 + Vite + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── components/        # Reusable UI + ProtectedRoute + questionnaire renderer
│   │   ├── contexts/          # AuthContext (Supabase Auth)
│   │   ├── features/          # Landing WorkspacePreview
│   │   ├── hooks/             # useDocumentTitle, useRealtimeTable
│   │   ├── layouts/           # 7 shared layouts
│   │   ├── lib/               # Supabase client, nav config, illustrative landing data
│   │   ├── pages/             # Route-level pages
│   │   ├── services/          # API & Supabase service clients
│   │   └── types/             # Shared TypeScript interfaces
│   ├── staticwebapp.config.json # Azure Static Web Apps SPA rewrite & security headers
│   └── .env.example
├── backend/                   # Python + FastAPI + Pydantic
│   ├── app/
│   │   ├── api/routes/        # health, projects, profiles, public_intake, analysis, questionnaires, tokens, briefs, notifications
│   │   ├── core/              # config, security (JWT + SHA-256 tokens), rate_limit
│   │   ├── prompts/           # Gemini requirement & questionnaire prompt templates
│   │   ├── schemas/           # Strict Pydantic request/response schemas
│   │   ├── services/          # supabase_client, gemini_service, requirement_engine, questionnaire_service, brief_sync, email_service, scope_diff
│   │   ├── validators/        # evidence_trace, scope_guard, conflict_detect, clarity_priority, readiness_score, prompt_injection
│   │   └── tests/             # pytest unit & end-to-end integration tests
│   ├── requirements.txt
│   └── .env.example
├── .github/workflows/
│   ├── azure-static-web-apps.yml     # Frontend CI/CD to Azure Static Web Apps (Free)
│   └── azure-app-service-backend.yml # Backend CI/CD to Azure App Service (Linux F1 Free)
├── supabase/
│   ├── config.toml            # Supabase CLI reference config
│   └── migrations/            # 4 ordered PostgreSQL migrations + RLS + RPCs + Realtime
├── docs/
│   ├── architecture.md        # Architecture, API reference, and security model
│   └── testing-and-qa.md      # QA verification results, limitations, AI disclosure
└── AGENTS.md                  # Mandatory development & Git workflow
```

---

## Local Setup

### 1. Supabase
Apply the 4 migrations in `supabase/migrations/` in order:
1. `20270101000001_initial_schema.sql`
2. `20270101000002_rls_and_tokens.sql`
3. `20270101000003_public_profile_fields.sql`
4. `20270101000004_brief_tokens_and_realtime.sql`

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Populate SUPABASE_URL, SUPABASE_ANON_KEY, GEMINI_API_KEY, etc.
uvicorn app.main:app --reload --port 8000
```
API docs: `http://localhost:8000/docs` · Health: `GET http://localhost:8000/api/health`

### 3. Frontend (React + Vite)
```bash
cd frontend
cp .env.example .env   # Populate VITE_API_BASE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```
*(Use `npm.cmd` on Windows PowerShell if script execution policy blocks `npm.ps1`.)*

---

## Deployment (Microsoft Azure — Free Tier)

- **Resource Group**: `briefready-rg` (`Azure for Students` subscription, allowed region: `eastasia`).
- **Frontend (Azure Static Web Apps — Free SKU)**:
  - Live URL: `https://kind-cliff-0e3ccf800.3.azurestaticapps.net`
  - Config: [frontend/staticwebapp.config.json](frontend/staticwebapp.config.json) (SPA fallback + security headers)
  - CI/CD: [.github/workflows/azure-static-web-apps.yml](.github/workflows/azure-static-web-apps.yml)
  - Build-time GitHub Secrets: `AZURE_STATIC_WEB_APPS_API_TOKEN`, `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- **Backend (Azure App Service — Linux F1 Free SKU, Python 3.12)**:
  - Live URL: `https://briefready-api-vd.azurewebsites.net`
  - Startup command: `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`
  - CI/CD: [.github/workflows/azure-app-service-backend.yml](.github/workflows/azure-app-service-backend.yml)
  - Configure `CORS_ORIGINS`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `EMAIL_PROVIDER`, `RESEND_API_KEY` / `BREVO_API_KEY`, and `NOTIFICATION_FROM_EMAIL` in Azure App Service Application Settings.
- **Database (Supabase)**: Run the 4 ordered SQL migrations in `supabase/migrations/` and add `https://kind-cliff-0e3ccf800.3.azurestaticapps.net` to Supabase Auth **Site URL** / **Redirect URLs**.
- **Estimated Azure cost**: **\$0.00 / month** (Free SKUs only; F1 Linux free tier sleeps after inactivity, so expect occasional cold starts).

---

## Verification Commands

```bash
# Backend
cd backend && .venv/Scripts/python -m pytest -v

# Frontend
cd frontend && npm run typecheck && npm run build
```

See [docs/testing-and-qa.md](docs/testing-and-qa.md) for verified test results, security audit findings, known limitations, and honest AI-assisted development disclosure.
