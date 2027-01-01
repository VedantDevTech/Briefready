<a id="top"></a>

<div align="center">

<img src="docs/assets/banners/briefready-hero.svg" alt="BriefReady — From Vague Requests to Client-Approved Scope" width="100%" />

<br/><br/>

<a href="https://briefready.vedantai.me"><img src="docs/assets/buttons/website-live.svg" alt="Launch Live Website" height="46" /></a>
&nbsp;&nbsp;
<a href="https://briefready.vedantai.me/demo"><img src="docs/assets/buttons/try-live-demo.svg" alt="Try Live Demo" height="46" /></a>
&nbsp;&nbsp;
<a href="#10-system-architecture"><img src="docs/assets/buttons/explore-architecture.svg" alt="Explore Architecture" height="46" /></a>

<br/><br/>

<img src="https://img.shields.io/badge/Google_Gemini-3.5_flash_lite-4F46E5?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini" />
<img src="https://img.shields.io/badge/React-18.3.1-2563EB?style=flat-square&logo=react&logoColor=white" alt="React" />
<img src="https://img.shields.io/badge/TypeScript-5.7.3-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/FastAPI-0.115+-0D9488?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
<img src="https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python" />
<img src="https://img.shields.io/badge/Supabase-Auth_%7C_RLS_%7C_RT-059669?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
<img src="https://img.shields.io/badge/PostgreSQL-15+-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
<img src="https://img.shields.io/badge/Microsoft_Azure-Free_Tier-0078D4?style=flat-square&logo=microsoftazure&logoColor=white" alt="Microsoft Azure" />
<img src="https://img.shields.io/badge/GitHub_Actions-Workflows_Configured-64748B?style=flat-square&logo=githubactions&logoColor=white" alt="GitHub Actions" />
<img src="https://img.shields.io/badge/Backend_Tests-46_Passed-059669?style=flat-square&logo=pytest&logoColor=white" alt="Backend Tests: 46 Passed" />
<img src="https://img.shields.io/badge/AI--Powered-Requirement_Engineering-4F46E5?style=flat-square" alt="AI-Powered Requirement Engineering" />
<img src="https://img.shields.io/badge/Status-Hackathon_Prototype-0D9488?style=flat-square" alt="Hackathon Prototype" />

</div>

---

<a id="01-quick-start-for-judges"></a>

## 01. Quick Start for Judges

You can evaluate BriefReady's **full developer workspace** and **live Google Gemini AI** in under 60 seconds — **no account registration required**.

1. Open **[https://briefready.vedantai.me/demo](https://briefready.vedantai.me/demo)** (runs the exact same light-theme Developer Workspace shell as authenticated users, marked with a **Guest Mode** badge).
2. Click any of the **four preloaded sample client requests** (or paste your own WhatsApp / email message):
   - **Website development** — dental clinic site with vague timeline and unfixed budget.
   - **Mobile application** — iOS/Android fitness coaching app with undecided pricing and push notifications.
   - **E-commerce platform** — handmade ceramics store with style notes and undecided shipping/tax rules.
   - **Contradictory requirements** — "static brochure site with zero budget" that simultaneously asks for accounts, payments, admin dashboard, and real-time chat.
3. Click **Analyse Request** to run live Gemini extraction with **EvidenceTrace**, **ScopeGuard**, **ConflictDetect**, **Clarity Priority Engine**, and an auto-generated adaptive questionnaire.
4. Open **Questionnaires** to preview the generated form (including the **Visual Preference Selector**).
5. Generate a shareable link (`/demo/q/:token`), open it in a separate tab or device, submit a response with an undecided or skipped field, and watch **Client Responses** and **Project Brief** reconcile automatically without duplicating requirements. *(Requires Supabase migration `000007` to be applied in production; see [Known Limitations](#22-known-limitations-and-future-roadmap).)*
6. Edit the brief, toggle items in the deliverables checklist, and click **Copy brief** or **Export .md**.

> **Direct Links:** Live App: [briefready.vedantai.me](https://briefready.vedantai.me) · Guest Demo: [briefready.vedantai.me/demo](https://briefready.vedantai.me/demo) · API Health: [briefready-api-vd.azurewebsites.net/api/health](https://briefready-api-vd.azurewebsites.net/api/health)

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="02-table-of-contents"></a>

## 02. Table of Contents

| | Section | | Section |
|---|---|---|---|
| **01** | [Quick Start for Judges](#01-quick-start-for-judges) | **13** | [AI Intelligence and Evidence Validation](#13-ai-intelligence-and-evidence-validation) |
| **02** | [Table of Contents](#02-table-of-contents) | **14** | [Technology Stack](#14-technology-stack) |
| **03** | [Project Overview](#03-project-overview) | **15** | [Impact and Benefits](#15-impact-and-benefits) |
| **04** | [Project at a Glance](#04-project-at-a-glance) | **16** | [Feasibility and Viability](#16-feasibility-and-viability) |
| **05** | [Problem Statement](#05-problem-statement) | **17** | [Use Cases and Usage Guide](#17-use-cases-and-usage-guide) |
| **06** | [Target Users and Pain Points](#06-target-users-and-pain-points) | **18** | [Security, Privacy and Responsible AI](#18-security-privacy-and-responsible-ai) |
| **07** | [Proposed Solution](#07-proposed-solution) | **19** | [Testing and Evaluation](#19-testing-and-evaluation) |
| **08** | [How BriefReady Works](#08-how-briefready-works) | **20** | [Live Deployment and Infrastructure](#20-live-deployment-and-infrastructure) |
| **09** | [End-to-End Product Workflows](#09-end-to-end-product-workflows) | **21** | [Installation and Local Setup](#21-installation-and-local-setup) |
| **10** | [System Architecture](#10-system-architecture) | **22** | [Known Limitations and Future Roadmap](#22-known-limitations-and-future-roadmap) |
| **11** | [Core Features](#11-core-features) | **23** | [Product Screenshot Gallery](#23-product-screenshot-gallery) |
| **12** | [Innovation and Uniqueness](#12-innovation-and-uniqueness) | **24** | [Team Contributions and AI Disclosure](#24-team-contributions-and-ai-disclosure) |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="03-project-overview"></a>

## 03. Project Overview

<p align="center">
  <img src="docs/assets/banners/briefready-logo.svg" alt="BriefReady Logo" height="56" />
</p>

**BriefReady** is an AI-powered client intake, requirement engineering, and project scope finalisation platform designed for freelancers, independent developers, digital agencies, and small development teams.

**It is NOT a freelancing marketplace.** It does not list freelancers, accept bids, or process payments. Instead, BriefReady solves the highest-friction stage before coding begins: **transforming vague, incomplete, and contradictory client messages into evidence-backed, collaboratively clarified, and client-approved project briefs.**

Unlike generic AI chat tools that confidently fill in missing details with assumptions, BriefReady pairs **Google Gemini (`gemini-3.5-flash-lite`)** with **deterministic Python validation rules** so every confirmed finding links back to verbatim client evidence, unresolved items stay explicitly marked **`To be confirmed`**, and approved scopes are locked against silent edits.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="04-project-at-a-glance"></a>

## 04. Project at a Glance

<img src="docs/assets/infographics/at-a-glance.svg" alt="BriefReady Project at a Glance" width="100%" />

| Attribute | Current Verified State |
|---|---|
| **Product Category** | AI-powered client intake & requirement engineering SaaS |
| **Production Frontend** | `https://briefready.vedantai.me` (Azure Static Web Apps Free, custom domain via Namecheap DNS) |
| **Production Backend** | `https://briefready-api-vd.azurewebsites.net` (Azure App Service Linux F1 Free, India South Central) |
| **AI Model** | `gemini-3.5-flash-lite` (real API calls; fails closed with HTTP `503` if unavailable) |
| **Database & Auth** | Supabase PostgreSQL + Auth (JWT) + Realtime + Row-Level Security (migrations `000001`–`000007`) |
| **Automated Tests** | `46 passed` in `backend/app/tests` (`pytest -v`) · `tsc --noEmit` & `vite build` pass |
| **Email Service** | Modular Resend / Brevo service (`onboarding@resend.dev` sandbox verified; custom domain pending) |
| **Monthly Azure Cost** | **`$0.00 / month`** (Azure for Students free SKUs only) |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="05-problem-statement"></a>

## 05. Problem Statement

Software projects frequently begin with short, unstructured messages sent over WhatsApp, email, or social DMs — for example:

> **"Build a modern website with online booking ASAP."**

<img src="docs/assets/infographics/problem-statement.svg" alt="Problem Statement Infographic" width="100%" />

### Traditional Communication vs. BriefReady

<img src="docs/assets/infographics/traditional-vs-briefready.svg" alt="Traditional Intake vs BriefReady" width="100%" />

| Dimension | Traditional Intake | BriefReady |
|---|---|---|
| **Source of truth** | Scattered chat threads, voice notes, emails | Single project workspace preserving the verbatim client message |
| **Ambiguous phrases ("ASAP", "modern")** | Interpreted silently by developer | Flagged as `unclear` (`To be confirmed`) and routed to targeted questions |
| **Missing details (budget, integrations)** | Discovered mid-build | Surfaced up front with priority ranking via **Clarity Priority Engine** |
| **Contradictory asks** | Missed until implementation conflicts arise | Caught early by **ConflictDetect** before development starts |
| **Design alignment** | Subjective adjectives ("clean", "sleek") | **Visual Preference Selector** cards + reference links |
| **Client sign-off** | Informal "looks good" messages | Expiring brief review link with immutable **ScopeLock** & **ScopeDiff** |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="06-target-users-and-pain-points"></a>

## 06. Target Users and Pain Points

| User Group | Primary Pain Point | How BriefReady Helps |
|---|---|---|
| **Freelancers** | Underquoting fixed-price projects because key details were missing during initial chat | Produces a structured blocker list, adaptive client questionnaire, and clear written scope before pricing |
| **Independent Developers** | Losing hours writing follow-up emails and chasing unconfirmed design preferences | Automates personalised clarification forms and translates style into concrete Visual Preference cards |
| **Digital Agencies** | Inconsistent discovery notes across team members and disputes over "out-of-scope" asks | Standardises intake through a public portal (`/p/:username`), **ScopeLock**, and **ScopeDiff** |
| **Project Managers** | Unclear readiness status and silent assumptions slipping into sprint backlogs | Tracks transparent Readiness Score, critical blockers, and strict provenance (`client_message` / `client_answer` / `ai_suggestion`) |
| **Clients (Non-Technical)** | Overwhelmed by technical jargon or forced to register just to explain a project idea | Zero-registration forms, plain-language conditional questions, and visual style cards |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="07-proposed-solution"></a>

## 07. Proposed Solution

<img src="docs/assets/infographics/solution-overview.svg" alt="BriefReady Solution Overview" width="100%" />

BriefReady combines **three entry workflows**, **a deterministic AI validation pipeline**, **adaptive client-facing questionnaires**, and **immutable brief versioning** inside one cohesive light-theme SaaS platform.

- **Never treats assumptions as confirmed scope:** Only verified quotes from the original request or explicit, non-conflicting client answers enter confirmed scope.
- **Preserves strict provenance:** Every statement retains whether it came from `client_message`, `client_answer`, or `ai_suggestion`.
- **Reconciles cleanly without duplicates:** Repeatedly syncing client responses rebuilds a deduplicated draft brief via `backend/app/services/brief_sync.py`.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="08-how-briefready-works"></a>

## 08. How BriefReady Works

Using the sample message **"Build a modern website with online booking ASAP."**, BriefReady separates what the client **actually stated**, what is **ambiguous**, and what is **completely missing**:

<img src="docs/assets/infographics/requirement-classification.svg" alt="Requirement Classification Example" width="100%" />

1. **Paste or receive a request** via the developer workspace (`/app/new-analysis`), public developer profile (`/p/:username`), or guest demo (`/demo`).
2. **Analyse and validate** through Gemini + **EvidenceTrace**, **ScopeGuard**, **ConflictDetect**, and the **Clarity Priority Engine**.
3. **Share a personalised adaptive questionnaire** (with conditional visibility rules and the **Visual Preference Selector**) via an expiring token URL.
4. **Receive and reconcile responses** into an editable project brief and deliverables checklist while keeping skipped, undecided, and conflicting items marked **`To be confirmed`**.
5. **Review, approve, and lock** the final scope with **ScopeLock**; subsequent edits create new drafts tracked by **ScopeDiff**.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="09-end-to-end-product-workflows"></a>

## 09. End-to-End Product Workflows

### A. Developer-Initiated Workflow

<img src="docs/assets/architecture/developer-workflow.svg" alt="Developer-Initiated Workflow" width="100%" />

```mermaid
flowchart LR
    A["Client Message (WhatsApp / Email)"] --> B["AI Analysis + Validation Engine"]
    B --> C["Adaptive Questionnaire"]
    C --> D["Share Expiring Link (/q/:token)"]
    D --> E["Client Submits (No Login)"]
    E --> F["Server-Side Brief Reconciliation"]
    F --> G["Editable Brief & Checklist"]
    G --> H["Client Approval (/brief/:token)"]
    H --> I["ScopeLock (Immutable v1)"]
    I --> J["New Draft (v2+) → ScopeDiff"]
```

### B. Client-Initiated Workflow

<img src="docs/assets/architecture/client-workflow.svg" alt="Client-Initiated Workflow" width="100%" />

```mermaid
flowchart LR
    A["Public Profile (/p/:username)"] --> B["Client Enters Project Idea"]
    B --> C["Live Gemini AI Questionnaire"]
    C --> D["Visual Preference Selector"]
    D --> E["Client Submits (No Login)"]
    E --> F["HMAC-Signed Commit to Supabase"]
    F --> G["Developer Notification"]
    G --> H["Draft Brief Finalisation"]
    H --> I["Client Review & Approval"]
```

### C. Frictionless Guest Demo Workflow

<img src="docs/assets/architecture/guest-demo-workflow.svg" alt="Guest Demo Workflow" width="100%" />

```mermaid
flowchart LR
    A["Try Live Demo (/demo)"] --> B["4 Samples or Custom Text"]
    B --> C["Real Gemini Analysis"]
    C --> D["Generate Shareable Link (/demo/q/:token)"]
    D --> E["Client Submits (Separate Tab/Device)"]
    E --> F["Auto-Poll + Idempotent brief_sync"]
    F --> G["Edit, Copy & Export (.md)"]
```

> **Data Isolation:** Registered user data lives permanently in the 10 RLS-protected core Supabase tables scoped by `auth.uid()`. Guest demo share links use two completely separate temporary tables (`guest_demo_questionnaires` and `guest_demo_responses`, migration `000007`) with **24-hour expiry**, **max 5 submissions**, **SHA-256 hashed tokens**, and **no foreign keys** to `auth.users` or developer projects.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="10-system-architecture"></a>

## 10. System Architecture

<img src="docs/assets/architecture/system-architecture.svg" alt="BriefReady Multilayer System Architecture" width="100%" />

### Security & Trust Boundaries

- **Frontend (Browser):** Holds only `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, and `VITE_PUBLIC_APP_URL`. Never receives Gemini, Resend, Brevo, or Supabase service-role credentials.
- **Backend (FastAPI on Azure App Service):** Holds all privileged secrets strictly server-side (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `BREVO_API_KEY`). Developer routes forward the caller's own Supabase JWT so PostgreSQL RLS is enforced on every query.
- **Public Token Routes:** Questionnaire (`/q/:token`), brief review (`/brief/:token`), and guest demo (`/demo/q/:token`) links store **only SHA-256 hex digests** in PostgreSQL and expire automatically.
- **Signed Public AI Intake:** Client-initiated `/p/:username` AI analyses are HMAC-signed server-side so public callers cannot tamper with AI-generated findings, evidence, readiness scores, or schemas before commit.
- **Email Service:** Modular `email_service.py` supports Resend and Brevo independently of database writes so email failures never lose client submissions.

### Azure Deployment Topology

<img src="docs/assets/architecture/deployment-topology.svg" alt="Azure Free-Tier Deployment Topology" width="100%" />

*DNS is managed via **Namecheap Advanced DNS** (CNAME record for `briefready.vedantai.me` pointing to Azure Static Web Apps). It is **not** hosted on Cloudflare.*

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="11-core-features"></a>

## 11. Core Features

| Area | Feature | Status |
|---|---|---|
| **Developer Workspace** | Supabase Auth (register, login, logout, immediate session redirect when email confirmation is disabled) | Implemented & Verified |
| **Developer Workspace** | Responsive collapsible sidebar, mobile drawer, Overview metrics computed from real stored rows | Implemented & Verified |
| **AI Requirement Engine** | Confirmed / Unclear / Missing classification, multilingual verbatim quotes, Readiness Score | Implemented & Verified |
| **AI Requirement Engine** | **EvidenceTrace**, **ScopeGuard**, **ConflictDetect**, **Clarity Priority Engine**, Feasibility Check | Implemented & Verified |
| **Smart Questionnaire** | Adaptive conditional questions, 10+ input types (dropdown, multi-select, radio, checkbox, text, textarea, number, budget, date, color, reference URLs, comments) | Implemented & Verified |
| **Design Alignment** | **Visual Preference Selector** (Minimalist, Luxury, Corporate, Creative, Dark, Elegant + custom notes + reference URLs) | Implemented & Verified |
| **Public Intake Portal** | Permanent developer profile (`/p/:username`), external contact links, no-login AI intake, honeypot + rate limit | Implemented & Verified |
| **Collaboration & Briefs** | Automatic server-side brief reconciliation (`brief_sync.py`), editable brief, deliverables checklist, Copy & Markdown export | Implemented & Verified |
| **Scope Governance** | Expiring brief review link, client approval, immutable **ScopeLock** (HTTP `409` + RLS), **ScopeDiff** comparison | Implemented & Verified |
| **Realtime & Notifications** | Supabase Realtime subscriptions, in-app notifications, modular Resend / Brevo email service | Implemented (Resend sandbox limited) |
| **Guest Demo Mode** | Unified dashboard shell (`/demo`), 4 sample requests, live Gemini, auto-sync, `.md` export, Supabase persistence | Code deployed; migration `000007` pending SQL run |
| **Exports & Tooling** | PDF brief export, drag-and-drop conditional rule builder, Redis rate limiting | Planned |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="12-innovation-and-uniqueness"></a>

## 12. Innovation and Uniqueness

<img src="docs/assets/infographics/innovation-highlights.svg" alt="Core Innovations" width="100%" />

| # | Innovation | What It Does | Real-World Advantage |
|---|---|---|---|
| 1 | **EvidenceTrace** | Verifies every quoted source phrase appears verbatim inside the original client message and maps character offsets | Eliminates fabricated quotes; click any quote to highlight its exact span |
| 2 | **ScopeGuard** | Checks whether a matching quote genuinely supports the extracted claim and downgrades unsupported assumptions | Stops hallucinated requirements from entering confirmed scope |
| 3 | **ConflictDetect** | Detects contradictory statements inside the original message and across multiple client responses | Catches impossible asks (e.g., "zero budget + payments + enterprise security") on day 1 |
| 4 | **Clarity Priority Engine** | Ranks missing/unclear questions by blocker severity | Keeps client questionnaires focused on high-impact decisions first |
| 5 | **Project Readiness Score** | Transparent 0–100 rubric with explicit critical-blocker tracking and disclaimer | Gives developers an honest pre-development readiness check (not a guarantee) |
| 6 | **Feasibility Check** | Flags unrealistic timeline/scope/budget combinations for human review | Encourages grounded estimates before quoting |
| 7 | **Adaptive Client Questionnaire** | Dynamically skips irrelevant follow-up questions based on previous answers | Reduces client drop-off while capturing deeper context |
| 8 | **Visual Preference Selector** | Interactive design style cards + custom notes + reference URLs | Replaces vague "make it modern" feedback with concrete direction |
| 9 | **Public Developer Intake Profile** | Permanent `/p/:username` link with external contact buttons + no-login AI intake | Turns portfolio/social visitors into structured enquiries automatically |
| 10 | **Automatic Response Reconciliation** | Server-side `brief_sync.py` merges verified findings and client answers idempotently | Prevents duplicate lines; keeps undecided/conflicting/skipped items unresolved |
| 11 | **ScopeLock** | Locks client-approved brief versions as immutable records (`409 Conflict` + RLS) | Protects both parties from silent scope overwrites |
| 12 | **ScopeDiff** | Compares structured fields between versions (budget, deadline, features, deliverables) without inventing cost estimates | Makes scope drift visible during review |
| 13 | **Frictionless Guest Demo** | Full unified workspace at `/demo` with 4 samples, real AI, and expiring shareable links | Judges and prospects evaluate the entire product without signing up |
| 14 | **Multilingual Requirement Analysis** | Verifies verbatim evidence across non-English scripts and phrases | Supports global freelance & agency client conversations |

### Manual Clarification vs. General AI Chat vs. BriefReady

| Capability | Manual Clarification | General-Purpose AI Chat | BriefReady |
|---|---|---|---|
| **Verbatim quote verification** | Manual search | None (can invent quotes) | **EvidenceTrace** (automated span check) |
| **Prevents silent assumptions** | Depends on discipline | Often fills gaps automatically | **ScopeGuard** downgrades unsupported claims |
| **Detects contradictions** | Easy to miss in chat | Best-effort prose | **ConflictDetect** + rule checks |
| **Adaptive shareable form** | Separate form tool | Copy-paste text only | Built-in expiring URL + **Visual Preference Selector** |
| **Response-to-brief sync** | Manual re-typing | Manual prompt pasting | Idempotent `brief_sync.py` keeping TBC items unresolved |
| **Immutable approved scope** | PDF email attachment | Not supported | **ScopeLock** + **ScopeDiff** |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="13-ai-intelligence-and-evidence-validation"></a>

## 13. AI Intelligence and Evidence Validation

<img src="docs/assets/architecture/ai-validation-pipeline.svg" alt="AI Validation Pipeline" width="100%" />

### Response Reconciliation Engine (`brief_sync.py`)

<img src="docs/assets/architecture/response-synchronization.svg" alt="Idempotent Response Synchronization" width="100%" />

Key backend modules:
- `backend/app/services/gemini_service.py` — calls Google Gemini (`gemini-3.5-flash-lite`) with XML-delimited untrusted input, strict JSON instructions, and transient HTTP `503`/timeout retries (max 2).
- `backend/app/services/requirement_engine.py` — orchestrates **EvidenceTrace**, **ScopeGuard**, **ConflictDetect**, **Clarity Priority Engine**, prompt-injection signal scanning, and transparent readiness scoring.
- `backend/app/services/questionnaire_service.py` — generates validated questionnaire schemas, normalizes option objects, strips dangling conditional references, and attaches Visual Preference style cards.
- `backend/app/services/brief_sync.py` — idempotent server-side reconciler that detects undecided keywords (`"maybe"`, `"tbd"`, `"not sure"`, etc.), flags conflicting answers across submissions, and never promotes an entire ambiguous message into confirmed scope.
- `backend/app/services/scope_diff.py` — compares structured brief versions and flags budget, deadline, feature, and deliverable changes without fabricating cost or timeline estimates.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="14-technology-stack"></a>

## 14. Technology Stack

<img src="docs/assets/infographics/technology-stack.svg" alt="BriefReady Technology Stack" width="100%" />

| Technology | Version / Tier | Role | Why Selected & Integration |
|---|---|---|---|
| **React** | `^18.3.1` | Frontend UI library | Component reuse across `/app`, `/demo`, `/p/:username`, `/q/:token`, and `/brief/:token` |
| **Vite** | `^6.1.0` | Build tool & dev server | Fast HMR and route-level lazy code splitting |
| **TypeScript** | `^5.7.3` | Static typing | Strict end-to-end interfaces matching FastAPI Pydantic schemas |
| **Tailwind CSS** | `^3.4.17` | Styling system | Consistent light-theme SaaS palette (`#4F46E5`, `#F8FAFC`, `#FFFFFF`, `#0F172A`, `#E2E8F0`) |
| **React Router** | `^7.1.5` | Client routing | Nested layouts + SPA fallback on Azure Static Web Apps |
| **React Hook Form + Zod** | `^7.54.2` / `^3.24.2` | Form validation | Schema-driven validation on auth, profile, and intake forms |
| **Lucide React** | `^0.475.0` | Icon system | Consistent, crisp UI iconography without emojis |
| **FastAPI** | `>=0.115.0` | Python API server | High-performance async/sync HTTP API with OpenAPI docs and DI |
| **Pydantic** | `>=2.9.0` | Schema validation | Strict parsing of Gemini JSON, API payloads, and brief versions |
| **Google Gemini API** | `gemini-3.5-flash-lite` | AI extraction & generation | Low-latency structured requirement extraction and questionnaire generation |
| **Supabase** | Auth / PostgreSQL / Realtime | Backend platform | JWT auth, RLS isolation, SHA-256 RPCs, live notifications, guest persistence (`000007`) |
| **Resend / Brevo** | REST API (server-side) | Email notifications | Modular provider abstraction with truthful delivery status |
| **Microsoft Azure** | Free SKUs (`$0/mo`) | Cloud hosting | Static Web Apps Free (frontend) + App Service Linux F1 Free (backend) |
| **pytest + httpx** | `>=8.3.0` / `>=0.27.0` | Automated testing | `46` unit and integration tests covering every safety rule and workflow |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="15-impact-and-benefits"></a>

## 15. Impact and Benefits

<img src="docs/assets/infographics/impact-benefits.svg" alt="Impact and Benefits by Role" width="100%" />

> **Note:** BriefReady is a newly built hackathon prototype; we do **not** claim fabricated user-study metrics, revenue figures, or percentage time-savings benchmarks. Benefits above describe the structural workflow improvements enabled by the implemented architecture.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="16-feasibility-and-viability"></a>

## 16. Feasibility and Viability

<img src="docs/assets/infographics/feasibility-viability.svg" alt="Feasibility and Viability" width="100%" />

- **Technical Feasibility:** Built entirely on proven open-source frameworks and managed services (React, FastAPI, Supabase PostgreSQL, Google Gemini). Deterministic Python guardrails mitigate LLM hallucination risk.
- **Operational Feasibility:** Clients never need to register, install software, or learn a project-management tool. Developers can adopt BriefReady incrementally by pasting a single client message or linking `/p/:username`.
- **Economic Viability (MVP):** Hosting runs at **`$0.00/month`** on Azure for Students Free SKUs (`Static Web Apps Free` + `App Service Linux F1 Free`). Per-IP sliding-window rate limits protect Gemini API quotas.
- **Proposed Future Business Model *(not currently implemented)*:**
  - *Free Tier:* Limited monthly analyses, 1 public profile, watermarked exports.
  - *Pro (Freelancer):* Unlimited projects, custom-domain email notifications, PDF brief exports.
  - *Agency Team:* Shared workspaces, RBAC, Linear/Jira integration, signed scope webhooks.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="17-use-cases-and-usage-guide"></a>

## 17. Use Cases and Usage Guide

<img src="docs/assets/infographics/visual-preference-selector.svg" alt="Visual Preference Selector" width="100%" />

### Four Built-In Sample Requests (Available in `/demo`)

These exact four samples are defined in [`frontend/src/lib/illustrative-data.ts`](frontend/src/lib/illustrative-data.ts):

| Sample | Input Prompt | What to Observe |
|---|---|---|
| **Website development** | *"Hi! We need a website for our dental clinic by next month. Patients should be able to book appointments online and see our services and doctors. We want it to look clean and modern, maybe with a WhatsApp button too. Budget is not fixed yet, and we might need reminders later."* | Confirmed booking/services with quotes, unclear timeline/WhatsApp scope, missing budget/reminders, Visual Preference Selector |
| **Mobile application** | *"We want to launch a fitness coaching mobile app for iOS and Android. Trainers should upload workout plans and clients should track daily progress and chat. Need it to feel sleek and motivating. Not sure about push notifications, subscription pricing, or our exact launch date yet."* | Cross-platform scope extracted, undecided monetization/notifications kept `To be confirmed` |
| **E-commerce platform** | *"Looking for an online store to sell handmade ceramics globally. Customers need product filters, cart, checkout, and order tracking. We want an elegant minimalist look with warm neutral tones. Budget around $6,000-$8,000 maybe, and we still need to decide on shipping integrations and tax handling."* | Tentative budget preserved without false certainty, shipping/tax questions prioritized |
| **Contradictory requirements** | *"We just want a simple static brochure website with no login required and zero budget. Also it needs an admin dashboard, user accounts, online booking with payments, and real-time chat. Please launch it next week with enterprise-level security."* | **ConflictDetect** flags budget/complexity and static-vs-auth contradictions immediately |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="18-security-privacy-and-responsible-ai"></a>

## 18. Security, Privacy and Responsible AI

<img src="docs/assets/infographics/responsible-ai.svg" alt="Security, Privacy and Responsible AI" width="100%" />

- **Row-Level Security (RLS):** Enabled on all 10 core tables (`profiles`, `projects`, `requirement_findings`, `questionnaires`, `questionnaire_access_tokens`, `questionnaire_responses`, `brief_versions`, `brief_access_tokens`, `client_approvals`, `notifications`) and both isolated guest tables (`guest_demo_questionnaires`, `guest_demo_responses` in migration `000007`).
- **SHA-256 Token Storage:** Questionnaire, brief review, and guest demo share tokens and owner secrets are stored solely as SHA-256 hex digests; owner secret comparison uses `hmac.compare_digest`.
- **Server-Side Secrets Only:** Zero references to `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`, or `BREVO_API_KEY` exist in `frontend/src/`.
- **Prompt-Injection Defense:** Client messages are wrapped in `<client_message>` delimiters and scanned for injection patterns; untrusted text is treated strictly as data, never instructions.
- **No Silent Mock Fallbacks:** Missing API keys or unmigrated tables return honest HTTP `503` errors rather than fabricating AI analysis or faking persistence.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="19-testing-and-evaluation"></a>

## 19. Testing and Evaluation

### Automated Verification Results (Latest Run)

| Check | Command | Actual Result |
|---|---|---|
| **Backend Test Suite** | `backend\.venv\Scripts\python.exe -m pytest -v` | **`46 passed, 1 warning in 2.45s`** |
| **Frontend Typecheck** | `npm.cmd run typecheck` (`tsc --noEmit`) | **Passed (0 errors)** |
| **Frontend Production Build** | `npm.cmd run build` (`tsc -b && vite build`) | **Passed (`vite build` in `8.61s`)** |
| **SVG XML Validation** | `xml.etree.ElementTree.fromstring` on all 25 assets | **Passed (25/25 valid XML)** |

### Test Coverage Highlights (`backend/app/tests/`)

- `test_analysis_engine.py` — fail-closed `503`, malformed JSON `502`, vague scoring, exact span verification, ScopeGuard downgrade, ConflictDetect, prompt-injection flagging, multilingual evidence.
- `test_questionnaires.py` — dangling condition stripping, Visual Preference style injection, end-to-end provenance preservation, short-token rejection.
- `test_brief_sync.py` — undecided/conflicting answers kept unresolved, never promoting raw ambiguous messages into confirmed scope.
- `test_briefs_and_email.py` — ScopeLock immutability (`409`), ScopeDiff change detection without invented estimates, truthful `not_configured` email status.
- `test_client_intake_ai.py` — honeypot rejection, strict rate limits (`429`), HMAC tampering rejection (`403`), service-role commit & email deduplication.
- `test_guest_demo.py` — fail-closed Gemini key, rate limits, share link lifecycle & `403` owner-secret isolation, **idempotent repeated `sync-brief`** with conflicting/undecided/unanswered answers.
- `test_e2e_workflows.py` — full Developer-Initiated and Client-Initiated lifecycles + cross-account isolation.

See [`docs/testing-and-qa.md`](docs/testing-and-qa.md) for the complete QA history.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="20-live-deployment-and-infrastructure"></a>

## 20. Live Deployment and Infrastructure

| Resource | SKU / Plan | Region | Live URL / Detail |
|---|---|---|---|
| **Frontend** | Azure Static Web Apps `Free` (`briefready-web`) | East Asia | [https://briefready.vedantai.me](https://briefready.vedantai.me) (default: `kind-cliff-0e3ccf800.3.azurestaticapps.net`) |
| **Backend** | Azure App Service Linux `F1 Free` (`briefready-api-vd`) | India South Central | [https://briefready-api-vd.azurewebsites.net](https://briefready-api-vd.azurewebsites.net) (moved from East Asia to resolve Gemini regional restriction) |
| **Custom Domain** | Namecheap Advanced DNS (`CNAME`) | Global | Free managed HTTPS certificate issued & active |
| **Database & Auth** | Supabase Free Project | Managed | Migrations `000001`–`000006` applied; `000007` pending SQL Editor execution |
| **CI/CD Workflows** | `.github/workflows/azure-static-web-apps.yml` & `azure-app-service-backend.yml` | GitHub Actions | Workflow files committed; **manual GitHub Secrets setup required** for automatic push deploys |

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="21-installation-and-local-setup"></a>

## 21. Installation and Local Setup

### Prerequisites
- Node.js 20+ (tested on Node 24)
- Python 3.12+
- A Supabase project, Google Gemini API key, and optional Resend or Brevo API key

### 1. Clone & Database Setup
```bash
git clone https://github.com/VedantDevTech/Briefready.git
cd Briefready
```
Apply the SQL migrations inside `supabase/migrations/` **in numerical order** (`000001` through `000007`) via the Supabase SQL Editor.

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Fill SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install            # On Windows PowerShell use npm.cmd if execution policy restricts npm.ps1
cp .env.example .env   # Fill VITE_API_BASE_URL, VITE_PUBLIC_APP_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm run dev
```
Open `http://localhost:5173` (landing page), `http://localhost:5173/demo` (guest workspace), or `http://localhost:5173/app` (registered workspace).

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="22-known-limitations-and-future-roadmap"></a>

## 22. Known Limitations and Future Roadmap

### Honest Known Limitations
1. **Supabase migration `000007` pending execution:** Until [`supabase/migrations/20270101000007_guest_demo_sessions.sql`](supabase/migrations/20270101000007_guest_demo_sessions.sql) is run in the Supabase SQL Editor, `POST /api/demo/questionnaire/share` returns HTTP `503` truthfully rather than falling back to fragile in-memory storage.
2. **Azure F1 free-tier cold starts:** The Linux F1 App Service sleeps after inactivity; the frontend runs a background `/api/health` warm-up request, and optional 5-minute UptimeRobot monitoring is recommended.
3. **Resend sandbox sender restriction:** `onboarding@resend.dev` can only deliver emails to the Resend account owner's email until a custom sending domain is verified.
4. **GitHub Actions secrets:** Workflow YAML files are configured in `.github/workflows/`, but repository secrets (`AZURE_STATIC_WEB_APPS_API_TOKEN`, `AZURE_WEBAPP_PUBLISH_PROFILE`, `VITE_*`) must be populated in GitHub Settings for automated push deployments; current deployments were executed via Azure CLI / SWA CLI.
5. **Single-worker rate limiter:** `SlidingWindowRateLimiter` operates in memory per worker; multi-replica production scaling should move to Redis.
6. **Frontend bundle advisory:** Vite emits a chunk-size advisory on the main bundle (`~498 kB` minified).

### Future Roadmap

<img src="docs/assets/infographics/future-roadmap.svg" alt="BriefReady Future Roadmap" width="100%" />

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="23-product-screenshot-gallery"></a>

## 23. Product Screenshot Gallery

BriefReady stores **only real, unedited captures** from the live application inside [`docs/assets/screenshots/`](docs/assets/screenshots/README.md). No fabricated mockups are committed.

| # | Screen | Route | Capture Status |
|---|---|---|---|
| 1 | Landing page hero & workspace preview | `/` | Slot reserved (`01-landing-page.png`) |
| 2 | Unified Guest Mode dashboard | `/demo` | Slot reserved (`02-guest-dashboard.png`) |
| 3 | AI requirement analysis (Confirmed / Unclear / Missing) | `/demo` · `/app/new-analysis` | Slot reserved (`03-ai-analysis.png`) |
| 4 | EvidenceTrace source highlighting | `/demo` · `/app/projects/:id` | Slot reserved (`04-evidence-highlighting.png`) |
| 5 | Adaptive questionnaire generation | `/demo` · `/app/questionnaires` | Slot reserved (`05-questionnaire-generation.png`) |
| 6 | Visual Preference Selector | `/demo` · `/q/:token` | Slot reserved (`06-visual-preference-selector.png`) |
| 7 | Public client questionnaire | `/demo/q/:token` · `/q/:token` | Slot reserved (`07-public-client-questionnaire.png`) |
| 8 | Client responses with provenance | `/demo` · `/app/responses` | Slot reserved (`08-client-responses.png`) |
| 9 | Editable brief & deliverables checklist | `/demo` · `/app/projects/:id` | Slot reserved (`09-editable-brief.png`) |
| 10 | ScopeLock & ScopeDiff | `/app/projects/:id` | Slot reserved (`10-scopelock-scopediff.png`) |
| 11 | Public developer intake profile | `/p/:username` | Slot reserved (`11-public-developer-profile.png`) |

See [`docs/assets/screenshots/README.md`](docs/assets/screenshots/README.md) for capture guidelines.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<a id="24-team-contributions-and-ai-disclosure"></a>

## 24. Team Contributions and AI Disclosure

- **Project Repository & Direction:** Maintained at [github.com/VedantDevTech/Briefready](https://github.com/VedantDevTech/Briefready). *(No unverified contributor splits or fictional team profiles are listed.)*
- **AI-Assisted Development Disclosure:** Significant portions of this repository — including monorepo scaffolding, React/TypeScript UI components, FastAPI routes, Pydantic schemas, SQL migrations, custom Python validation rules, pytest test suites, Azure deployment configuration, and these SVG documentation assets — were designed and implemented with AI coding assistance under developer direction and review.
- **Open-Source Packages Used:** React, Vite, TypeScript, Tailwind CSS, `lucide-react`, `react-router-dom`, `react-hook-form`, `zod`, `@supabase/supabase-js`, `class-variance-authority`, `clsx`, `tailwind-merge`, FastAPI, Pydantic, `pydantic-settings`, Uvicorn, `httpx`, and `pytest`.
- **Illustrative Data:** Sample requests in `frontend/src/lib/illustrative-data.ts` are clearly labeled as illustrative / sample data inside both the landing preview and Guest Mode.

<div align="right"><a href="#top">↑ Back to Top</a></div>

---

<p align="center">
  <img src="docs/assets/banners/briefready-footer.svg" alt="BriefReady Footer" width="100%" />
</p>
