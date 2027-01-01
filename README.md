<a id="top"></a>

<div align="center">

<img src="docs/assets/banners/briefready-logo.svg" alt="BriefReady Logo" height="68" />

<h1>BriefReady</h1>

<p><strong>From Vague Requests to Client-Approved Scope</strong></p>

<p>AI-powered client intake, evidence-backed requirement engineering, adaptive questionnaires, and immutable scope finalisation for freelancers, developers, and agencies.</p>

<p>
  <a href="https://briefready.vedantai.me"><img src="docs/assets/buttons/website-live.svg" alt="Launch Live Website" height="44" /></a>
  &nbsp;&nbsp;
  <a href="https://briefready.vedantai.me/demo"><img src="docs/assets/buttons/try-live-demo.svg" alt="Try Live Demo" height="44" /></a>
  &nbsp;&nbsp;
  <a href="#system-architecture"><img src="docs/assets/buttons/explore-architecture.svg" alt="Explore Architecture" height="44" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Microsoft_Azure-Free_Tier-0078D4?style=flat-square&logo=microsoftazure&logoColor=white" alt="Microsoft Azure" />
  <img src="https://img.shields.io/badge/Google_Gemini-3.5_flash_lite-4F46E5?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/React-18.3-2563EB?style=flat-square&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/FastAPI-0.115+-0D9488?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Supabase-Auth_%7C_RLS_%7C_RT-059669?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PostgreSQL-15+-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/GitHub-Repository-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" />
  <img src="https://img.shields.io/badge/Tests-51_Passed-059669?style=flat-square&logo=pytest&logoColor=white" alt="Backend Tests: 51 Passed" />
</p>

<br/>

<img src="docs/assets/banners/briefready-hero.svg" alt="BriefReady — From Vague Requests to Client-Approved Scope" width="100%" />

</div>

---

<a id="quick-start-for-judges"></a>

## Quick Start for Judges

Evaluate the **complete developer workspace** and **live Google Gemini AI** without creating an account:

1. Open **[https://briefready.vedantai.me/demo](https://briefready.vedantai.me/demo)** (runs the unified Developer Workspace in **Guest Mode**).
2. Click any of the **four sample requests** (*Website development*, *Mobile application*, *E-commerce platform*, *Contradictory requirements*) or paste your own message.
3. Click **Analyse Request** to run live Gemini extraction with **EvidenceTrace**, **ScopeGuard**, **ConflictDetect**, and an auto-generated adaptive questionnaire.
4. Preview the questionnaire and **Visual Preference Selector** in **Questionnaires**, generate a real **shareable link** (`/demo/q/:token`, persisted in Supabase for 24 hours), and submit a test response in another tab or device.
5. Watch **Client Responses** auto-sync into the structured **Project Brief** (with **View Brief / Edit Brief** modes, expandable evidence quotes, deliverables checklist, Copy, and `.md` export).

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="contents"></a>

## Contents

[Overview](#project-overview) · [Problem & Solution](#problem-and-solution) · [Workflows](#end-to-end-workflows) · [System Architecture](#system-architecture) · [Innovations](#innovation-and-uniqueness) · [Tech Stack](#technology-stack) · [Security & AI](#security-and-responsible-ai) · [Testing](#testing-and-verification) · [Local Setup](#installation-and-local-setup) · [Scope & Roadmap](#current-scope-and-future-roadmap) · [Screenshots](#product-screenshot-gallery) · [Disclosure](#team-and-ai-disclosure)

---

<a id="project-overview"></a>

## Project Overview

**BriefReady** helps freelancers, independent developers, digital agencies, and small teams turn vague, incomplete, and contradictory client messages into **evidence-backed, client-approved project briefs** before development begins. *(It is not a freelancing marketplace, bidding platform, or payment system.)*

<img src="docs/assets/infographics/at-a-glance.svg" alt="BriefReady Project at a Glance" width="100%" />

| Highlight | Verified Live Status |
|---|---|
| **Live Web App** | [briefready.vedantai.me](https://briefready.vedantai.me) · Guest Demo: [/demo](https://briefready.vedantai.me/demo) |
| **Backend API** | [briefready-api-vd.azurewebsites.net](https://briefready-api-vd.azurewebsites.net/api/health) (FastAPI · Python 3.12 · India South Central) |
| **AI Engine** | Google Gemini `gemini-3.5-flash-lite` with enforced `responseSchema` & deterministic Python validation |
| **Database & Auth** | Supabase PostgreSQL + Auth + Realtime + RLS (migrations `000001`–`000007` applied & verified) |
| **Hosting Cost** | **`$0.00 / month`** on Azure for Students Free SKUs — [Deployment Guide](docs/DEPLOYMENT.md) |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="problem-and-solution"></a>

## Problem and Solution

Projects routinely start with a single ambiguous message like **"Build a modern website with online booking ASAP."** — causing unclear scope, missing deadlines, repeated follow-ups, hidden contradictions, and unpaid rework.

<img src="docs/assets/infographics/problem-statement.svg" alt="Problem Statement" width="100%" />

<img src="docs/assets/infographics/traditional-vs-briefready.svg" alt="Traditional Intake vs BriefReady" width="100%" />

<img src="docs/assets/infographics/solution-overview.svg" alt="BriefReady Transformation Overview" width="100%" />

<img src="docs/assets/infographics/requirement-classification.svg" alt="Requirement Classification Example" width="100%" />

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="end-to-end-workflows"></a>

## End-to-End Workflows

BriefReady supports **three complete entry workflows**, isolating temporary guest data from permanent registered-user projects.

### Developer-Initiated Workflow
<img src="docs/assets/architecture/developer-workflow.svg" alt="Developer-Initiated Workflow" width="100%" />

### Client-Initiated Intake Portal (`/p/:username`)
<img src="docs/assets/architecture/client-workflow.svg" alt="Client-Initiated Workflow" width="100%" />

### Frictionless Guest Demo (`/demo`)
<img src="docs/assets/architecture/guest-demo-workflow.svg" alt="Guest Demo Workflow" width="100%" />

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="system-architecture"></a>

## System Architecture

```mermaid
flowchart TB
    subgraph Access["Access Paths"]
        DEV["Registered Developer<br/>(/app · Supabase JWT)"]
        PUB["Public Client<br/>(/p/:user · /q/:tok · /brief/:tok)"]
        GST["Guest Judge / Visitor<br/>(/demo · /demo/q/:tok)"]
    end

    subgraph Frontend["Frontend — Azure Static Web Apps (Free)"]
        FE["React 18 + TypeScript + Vite<br/>briefready.vedantai.me<br/>(Namecheap DNS + HTTPS)"]
    end

    subgraph Backend["Backend — Azure App Service Linux F1 (India South Central)"]
        API["FastAPI API Gateway<br/>CORS · Rate Limits · Token Checks"]
        AI["Requirement Validation Engine<br/>EvidenceTrace · ScopeGuard · ConflictDetect"]
        QN["Questionnaire Generator<br/>Adaptive + Visual Preference Selector"]
        SYNC["Brief Reconciliation Engine<br/>brief_sync · ScopeLock · ScopeDiff"]
        MAIL["Notification Service<br/>Resend / Brevo (Server-Side)"]
    end

    subgraph External["Cloud & External Services"]
        GEM["Google Gemini API<br/>(gemini-3.5-flash-lite + responseSchema)"]
        SUP["Supabase PostgreSQL + Auth + Realtime<br/>10 Core RLS Tables + 2 Guest Tables (000007)"]
        EMAIL["Resend / Brevo SMTP API"]
    end

    DEV -->|"Authenticated HTTPS + JWT"| FE
    PUB -->|"Public HTTPS + Expiring Token"| FE
    GST -->|"Guest HTTPS + Owner Secret"| FE

    FE -->|"REST /api/* (anon key only)"| API
    API -->|"Validate & extract"| AI
    API -->|"Generate schema"| QN
    API -->|"Reconcile answers"| SYNC
    API -->|"Trigger alerts"| MAIL

    AI -->|"Structured JSON request"| GEM
    QN -->|"Structured JSON request"| GEM
    API -->|"JWT (RLS) / service_role RPC"| SUP
    SYNC -->|"Immutable Lock & Draft Sync"| SUP
    MAIL -->|"Server-side delivery"| EMAIL
```

<img src="docs/assets/architecture/system-architecture.svg" alt="Multilayer System Architecture Infographic" width="100%" />

### AI Validation & Response Reconciliation

<img src="docs/assets/architecture/ai-validation-pipeline.svg" alt="AI Validation Pipeline" width="100%" />

<img src="docs/assets/architecture/response-synchronization.svg" alt="Idempotent Response Synchronization" width="100%" />

### Cloud Deployment Topology

<img src="docs/assets/architecture/deployment-topology.svg" alt="Azure Deployment Topology" width="100%" />

*Full operational setup, DNS records, environment variables, and CI/CD secret configuration live in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).*

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="innovation-and-uniqueness"></a>

## Innovation and Uniqueness

<img src="docs/assets/infographics/innovation-highlights.svg" alt="Core Innovations" width="100%" />

| Innovation | Role & Real-World Advantage |
|---|---|
| **EvidenceTrace** | Verifies quoted spans appear verbatim in the original client message and highlights exact source offsets in the UI |
| **ScopeGuard** | Downgrades confirmed claims when quoted evidence does not genuinely support the extracted meaning |
| **ConflictDetect** | Flags contradictory asks inside the initial request and across multiple client questionnaire replies |
| **Clarity Priority Engine** | Ranks clarification questions by blocker severity so clients answer high-impact gaps first |
| **Readiness Score & Feasibility** | Transparent 0–100 documentation-clarity score with critical blockers and non-guarantee disclaimer |
| **Adaptive Questionnaire** | Generates conditional forms with 10+ input types and skips irrelevant follow-ups automatically |
| **Visual Preference Selector** | Replaces vague design adjectives with interactive style cards, notes, and reference URLs |
| **Public Developer Profile** | Permanent `/p/:username` portal turning portfolio visitors into structured enquiries (no client login) |
| **Idempotent Brief Sync** | Server-side `brief_sync.py` prevents duplicate lines and keeps undecided/conflicting/skipped answers `To be Confirmed` |
| **ScopeLock & ScopeDiff** | Freezes client-approved briefs (`409 Conflict` + RLS) and tracks structured changes across versions |
| **Guest Demo & Multilingual Support** | Full unified workspace at `/demo` with 24h Supabase-backed links and cross-language verbatim quote verification |

### Comparison

| Capability | Manual Clarification | General-Purpose AI Chat | BriefReady |
|---|---|---|---|
| **Verbatim quote verification** | Manual search | None | **EvidenceTrace** (span-verified) |
| **Prevents silent assumptions** | Manual discipline | Often fills gaps | **ScopeGuard** downgrades |
| **Detects contradictions** | Easy to miss | Best-effort prose | **ConflictDetect** + rules |
| **Shareable adaptive form** | Separate tool | Text only | Built-in expiring URL + **Visual Prefs** |
| **Response-to-brief sync** | Re-typing | Copy-pasting | Idempotent `brief_sync.py` |
| **Immutable approved scope** | Static PDF | None | **ScopeLock** + **ScopeDiff** |

<img src="docs/assets/infographics/visual-preference-selector.svg" alt="Visual Preference Selector" width="100%" />

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="technology-stack"></a>

## Technology Stack

<img src="docs/assets/infographics/technology-stack.svg" alt="BriefReady Technology Stack" width="100%" />

| Layer | Technologies | Purpose |
|---|---|---|
| **Frontend** | React `18.3.1`, TypeScript `5.7.3`, Vite `6.1.0`, Tailwind CSS `3.4.17`, React Router `7.1.5`, React Hook Form + Zod | Unified light-theme SaaS UI shared across `/app`, `/demo`, `/p/:username`, `/q/:token`, and `/brief/:briefId` |
| **Backend** | Python `3.12`, FastAPI `>=0.115.0`, Pydantic `>=2.9.0`, `httpx` | Structured REST API, token validation, rate limiting, and reconciliation logic |
| **AI Intelligence** | Google Gemini `gemini-3.5-flash-lite` + custom Python validators | Enforced `responseSchema` structured output with `finishReason` checks and retries |
| **Data & Auth** | Supabase PostgreSQL, Auth (JWT), Realtime | RLS isolation, SHA-256 token RPCs, live notifications, persistent guest demo tables (`000007`) |
| **Email & Cloud** | Resend / Brevo, Azure Static Web Apps `Free`, Azure App Service `F1 Free`, Namecheap DNS | Zero-cost MVP hosting with managed HTTPS and modular email abstraction |

<img src="docs/assets/infographics/impact-benefits.svg" alt="Impact and Benefits by Role" width="100%" />

<img src="docs/assets/infographics/feasibility-viability.svg" alt="Feasibility and Viability" width="100%" />

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="security-and-responsible-ai"></a>

## Security and Responsible AI

<img src="docs/assets/infographics/responsible-ai.svg" alt="Security, Privacy and Responsible AI" width="100%" />

- **Strict RLS & Isolation:** Row-Level Security enabled on all 10 core tables and both guest demo tables (`guest_demo_questionnaires`, `guest_demo_responses` — `anon` blocked with `401 / 42501`).
- **SHA-256 Token Hashing:** Questionnaire, brief review, and guest demo share tokens and owner secrets are stored only as SHA-256 hex digests (`hmac.compare_digest` verification).
- **Server-Side Secrets Only:** Privileged API keys (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) never enter `frontend/src/`.
- **Prompt-Injection Defense:** Client messages are wrapped in `<client_message>` tags, scanned for injection patterns, and treated strictly as data.
- **No Fake AI Fallbacks:** Structured output failures retry up to 2 additional times and surface clear, user-friendly messages while preserving the original input.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="testing-and-verification"></a>

## Testing and Verification

| Check | Actual Verified Result |
|---|---|
| **Backend Test Suite (`pytest -v`)** | **`51 passed, 1 warning in 2.15s`** (includes Gemini structured output, retry recovery, truncation/safety checks, idempotent guest sync, conflict handling, ScopeLock, ScopeDiff, RLS & E2E lifecycle) |
| **Frontend Build (`typecheck` + `vite build`)** | **Passed (0 TypeScript errors)** |
| **Live Production Restaurant Prompt** | `POST /api/demo/analyse` → `200` (`confirmed: 2`, `unclear: 2`, `missing: 3`, `readiness: 35`, `verified_quotes: 7`); questionnaire → `200` (`6` questions, `visual_pref: True`) |
| **Live Restart Persistence Test** | Share link (`storage_mode: supabase`) survived a real `az webapp restart` (`GET /api/demo/q/:token` → `200`) |

Detailed QA logs and security verification results are maintained in [`docs/testing-and-qa.md`](docs/testing-and-qa.md).

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="installation-and-local-setup"></a>

## Installation and Local Setup

```bash
git clone https://github.com/VedantDevTech/Briefready.git
cd Briefready
```

1. **Supabase:** Apply `supabase/migrations/20270101000001_initial_schema.sql` through `20270101000007_guest_demo_sessions.sql` in order via the SQL Editor.
2. **Backend:** `cd backend && python -m venv .venv && pip install -r requirements.txt` → configure `.env` from `.env.example` → `uvicorn app.main:app --reload --port 8000`.
3. **Frontend:** `cd frontend && npm install` → configure `.env` from `.env.example` → `npm run dev` (`http://localhost:5173`).

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="current-scope-and-future-roadmap"></a>

## Current Scope and Future Roadmap

**Current MVP Scope:** All core workflows — live Gemini analysis with structured outputs, adaptive questionnaires, Visual Preference Selector, Supabase-backed guest demo sharing, structured View/Edit briefs, ScopeLock, ScopeDiff, public developer profiles, and Realtime in-app notifications — are implemented and deployed live on Azure Free tier.

**Settings & Configuration:** Developers can manage their public profile slug, skills, services, portfolio URL, and external contact channels from the workspace, while platform settings (API keys, CORS origins, Supabase Auth redirect URLs, email provider keys, and custom domain DNS) are kept strictly server-side. External email delivery currently uses Resend's sandbox sender until a custom sending domain is verified, and automated GitHub Actions push deployments await repository secret configuration (see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)).

<img src="docs/assets/infographics/future-roadmap.svg" alt="BriefReady Future Roadmap" width="100%" />

### Future Scope

- **Verified Custom Email Domain:** Complete Resend domain verification for automated external delivery of questionnaire invitations, clarification requests, response alerts, and brief approval emails.
- **Scale & Reliability:** Migrate rate limiting to Redis for multi-replica deployments and add automated Playwright end-to-end browser checks in CI.
- **Rich Exports & Visual Rule Builder:** Add PDF brief exports alongside Markdown and a drag-and-drop conditional logic editor inside the questionnaire builder.
- **Team Workspaces & Integrations:** Introduce multi-user agency roles (RBAC), Linear/Jira issue syncing, and signed scope-change webhooks.
- **Voice & Document Intake:** Support uploading PDFs, proposal notes, and voice-to-text client transcripts directly into the requirement validation pipeline.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="product-screenshot-gallery"></a>

## Product Screenshot Gallery

BriefReady reserves slots for **real, unedited screenshots** captured from the live application — no fabricated mockups are included. See [`docs/assets/screenshots/README.md`](docs/assets/screenshots/README.md) for all 11 planned screen slots (`01-landing-page.png` through `11-public-developer-profile.png`).

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="team-and-ai-disclosure"></a>

## Team and AI Disclosure

- **Repository:** [github.com/VedantDevTech/Briefready](https://github.com/VedantDevTech/Briefready)
- **AI-Assisted Development:** Significant portions of this repository (scaffolding, UI components, FastAPI routes, Pydantic schemas, SQL migrations, Python validation rules, pytest suites, Azure deployment configs, and SVG documentation assets) were developed with AI coding assistance under developer direction and review.
- **Sample Data:** The four preloaded Guest Mode prompts (`frontend/src/lib/illustrative-data.ts`) are clearly labeled as sample requests.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<p align="center">
  <img src="docs/assets/banners/briefready-footer.svg" alt="BriefReady Footer" width="100%" />
</p>
