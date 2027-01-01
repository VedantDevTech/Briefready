# BriefReady

**Turn vague client requests into clear, evidence-backed, client-approved project briefs before development begins.**

BriefReady is an AI-powered client intake, requirement engineering, and project scope finalisation platform for freelancers, developers, digital agencies, and small development teams. It is **not** a freelancing marketplace, directory, bidding platform, or payment processor.

## Live Deployment (Microsoft Azure — Free Tier)

- **Custom Domain (configured via Cloudflare CNAME)**: `https://briefready.vedantai.me` → `kind-cliff-0e3ccf800.3.azurestaticapps.net`
- **Frontend (Azure Static Web Apps — Free, East Asia)**: https://kind-cliff-0e3ccf800.3.azurestaticapps.net
- **Backend API (Azure App Service — Linux F1 Free, Python 3.12, East Asia)**: https://briefready-api-vd.azurewebsites.net
- **Health Check**: https://briefready-api-vd.azurewebsites.net/api/health
- **Estimated Azure Cost**: **\$0.00 / month** (Free SKUs only)

### Cloudflare DNS & Cold-Start Prevention
- **Cloudflare DNS record** for `vedantai.me`: `CNAME` · Name: `briefready` · Target: `kind-cliff-0e3ccf800.3.azurestaticapps.net` · Proxy: **DNS only (grey cloud)** until Azure issues the free managed TLS certificate.
- **UptimeRobot (Free, 5-min HTTP monitors)**:
  - `https://briefready-api-vd.azurewebsites.net/api/health`
  - `https://briefready.vedantai.me`
- **Frontend background warm-up**: non-blocking `GET /api/health` on app load (`src/lib/warmup.ts`). Landing page stays completely independent of backend availability.

---

## Problem Statement & Proposed Solution

**Problem:** Freelancers and small teams routinely receive incomplete, ambiguous, or contradictory project requests over WhatsApp, email, and social media. Starting development from assumptions leads to scope creep, missed deadlines, and disputes.

**Solution:** BriefReady wraps raw client requests in a responsible, evidence-backed clarification workflow:
1. Extract confirmed, unclear, and missing requirements with verbatim source quotations.
2. Generate adaptive, project-specific client questionnaires delivered over secure expiring links.
3. Reconcile submitted answers into an editable project brief without ever promoting undecided or conflicting answers as confirmed.
4. Lock the client-approved version via **ScopeLock** and track future revisions with **ScopeDiff**.

---

## Complete Product Workflows

- **Developer-initiated workflow**: Paste client request → AI analysis (`EvidenceTrace`, `ScopeGuard`, `ConflictDetect`, `Clarity Priority Engine`, Readiness Score) → Generate adaptive questionnaire → Share expiring link → Client completes form → Auto-sync draft brief → Client approves & locks scope (`ScopeLock`) → Track revisions (`ScopeDiff`).
- **Client-initiated workflow**: Permanent public developer profile (`/p/:username`) → **Contact Developer** (external link) or **Submit Project Requirements** (no registration required, rate-limited, honeypot-protected) → Enquiry appears directly in developer dashboard → Clarify & finalise brief.

---

## Architecture Overview

```text
Browser (React 18 + Vite + TypeScript + Tailwind CSS on Azure Static Web Apps)
  ├── Supabase Auth + Publishable Anon Key (PostgreSQL RLS enforced on all 10 tables)
  ├── Supabase Realtime (notifications, questionnaire_responses, brief_versions)
  └── FastAPI Backend (Azure App Service Linux F1 Free, Python 3.12)
        ├── Google Gemini API (gemini-3.5-flash-lite, retry backoff on 503)
        ├── Custom Python Validators (EvidenceTrace, ScopeGuard, ConflictDetect, Clarity Priority, Readiness Score)
        ├── Brief Sync & ScopeDiff Engine
        └── Resend / Brevo Server-Side Email Service (truthful delivery states)
```

---

## Core & Additional Innovations

### Three Core Innovations
1. **EvidenceTrace**: Verifies every quoted source phrase against the preserved original client message (exact and whitespace-normalized matching) and renders clickable source highlights.
2. **ScopeGuard**: Evaluates semantic support — downgrading speculative claims, unmentioned tech stacks, and unbacked numeric figures even when a quote matches verbatim.
3. **Clarity Priority Engine**: Deterministically prioritises clarification questions by critical blocker impact and weighted requirement categories.

### Additional Capabilities
- **ConflictDetect**: Deterministic contradiction detection (e.g., no-login vs. admin dashboard, static site vs. online booking).
- **Visual Preference Selector**: Interactive design style cards (`Minimalist`, `Luxury`, `Corporate`, `Creative`, `Dark`, `Elegant`) with multi-select, custom notes, and reference links.
- **ScopeLock & ScopeDiff**: Immutable approved brief versions (`409 Conflict` on mutation) plus version-to-version diff highlighting review impacts without inventing cost or timeline estimates.
- **Multilingual & Prompt-Injection Defense**: Keeps quotations verbatim in the original language and wraps untrusted client messages inside `<client_message>` tags.

---

## Technology Stack

- **Frontend**: React 18, Vite 6, TypeScript, Tailwind CSS, React Router (lazy route code-splitting), React Hook Form, Zod, Lucide Icons, `@supabase/supabase-js`
- **Backend**: Python 3.12+, FastAPI, Pydantic, Uvicorn, `httpx`, `pytest`
- **AI**: Google Gemini API (`gemini-3.5-flash-lite`) + custom Python validation modules
- **Database & Auth**: Supabase PostgreSQL (10 RLS-protected tables + `SECURITY DEFINER` SHA-256 token RPCs), Supabase Auth, Supabase Realtime
- **Email**: Resend / Brevo (server-side only, truthful delivery states)
- **Hosting & CI/CD**: Azure Static Web Apps (Free), Azure App Service (Linux F1 Free), GitHub Actions

---

## Actual Verification Results

- **Backend `pytest -v`**: **`37 passed`** (unit, security, validator, reconciliation, and E2E lifecycle tests).
- **Live external service verification**:
  - **Supabase (`fjthdyhttlzyzdjavcls.supabase.co`)**: All 10 tables, RPCs, cross-account RLS isolation (`404`), Workflow A, and Workflow B verified live.
  - **Google Gemini (`gemini-3.5-flash-lite`)**: Verified live on vague, contradictory/prompt-injection, and questionnaire generation inputs.
  - **Resend**: API key verified live (`HTTP 200` on `GET /domains`). Custom sending domain is not yet verified, so `onboarding@resend.dev` delivers only to the Resend account owner's email.
  - **Azure Live Endpoints**: Verified `HTTP 200` on all direct SPA routes and `GET /api/health` with matching CORS headers.

---

## Privacy, Responsible AI & Known Limitations

- **Responsible AI**: Never presents assumptions as confirmed requirements; preserves original messages verbatim; distinguishes `client_message`, `client_answer`, and `ai_suggestion`; marks unresolved/undecided/conflicting answers as *To be confirmed*; readiness score includes a mandatory non-guarantee disclaimer.
- **Security**: All privileged keys stay strictly server-side; expiring tokens are stored only as SHA-256 hex digests; public enquiries apply honeypot filtering and sliding-window rate limiting.
- **Known Limitations**:
  - Resend custom domain verification is pending for external client emails.
  - Azure App Service Linux F1 free tier sleeps after inactivity (occasional cold starts).
  - In-memory rate limiter is single-worker (production multi-instance deployments should use Redis).
  - Drag-and-drop question reordering and PDF export are planned roadmap items.

---

## Local Setup & Verification

```bash
# Backend
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend
cp .env.example .env
npm install
npm run dev

# Verification
cd backend && .venv/Scripts/python -m pytest -v
cd frontend && npm run typecheck && npm run build
```

---

## AI-Assisted Development Disclosure

BriefReady was designed and developed with AI coding assistance under developer direction. Open-source libraries reused include React, Vite, TypeScript, Tailwind CSS, React Router, React Hook Form, Zod, Lucide React, `@supabase/supabase-js`, FastAPI, Pydantic, Uvicorn, `httpx`, and `pytest`. Only the landing page preview (`frontend/src/lib/illustrative-data.ts`) contains illustrative sample data, explicitly labeled in the UI.
