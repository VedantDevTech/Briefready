# BriefReady

An AI-powered client intake, requirement engineering, and project scope finalisation platform for freelancers, developers, digital agencies, and small development teams.

BriefReady turns vague client messages into evidence-backed, collaboratively clarified, and client-approved project briefs before development begins.

> **Status: Phase 1 (Foundation & Shell)**
>
> This repository currently contains the monorepo foundation, design system, marketing landing page, responsive developer workspace shell, placeholder module routes, shared TypeScript types, and the FastAPI backend structure with a working `/api/health` endpoint. Database persistence, Gemini AI integration, authentication, and email notifications are planned for subsequent phases.

---

## Project Structure

```text
BriefReady/
├── frontend/                  # React + Vite + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── components/        # Reusable app & ui components
│   │   ├── features/          # Feature-specific modules (landing preview, etc.)
│   │   ├── hooks/             # Custom React hooks
│   │   ├── layouts/           # Reusable page layouts (7 layouts)
│   │   ├── lib/               # Utilities, nav config, illustrative sample data
│   │   ├── pages/             # Route-level pages
│   │   ├── services/          # API client layer
│   │   └── types/             # Shared TypeScript interfaces
│   └── .env.example
├── backend/                   # Python + FastAPI + Pydantic
│   ├── app/
│   │   ├── api/routes/        # API routes (health endpoint in Phase 1)
│   │   ├── core/              # Settings and config
│   │   ├── prompts/           # Reserved for Gemini prompts (Phase 3)
│   │   ├── schemas/           # Pydantic schemas
│   │   ├── services/          # Reserved for AI & workflow services
│   │   ├── tests/             # API tests
│   │   └── validators/        # Reserved for custom validation rules
│   ├── requirements.txt
│   └── .env.example
├── supabase/
│   └── migrations/            # Reserved for PostgreSQL migrations (Phase 2)
├── docs/
│   └── architecture.md        # Architecture and roadmap overview
└── .gitignore
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (tested with Node 24)
- **Python** 3.11+ (tested with Python 3.15)

### 1. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

*(On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`, and `Copy-Item .env.example .env`.)*

Frontend dev server runs at `http://localhost:5173`.

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Health check endpoint: `GET http://localhost:8000/api/health`

Interactive API docs: `http://localhost:8000/docs`

### 3. Running Verification Checks

Frontend:
```bash
cd frontend
npm run typecheck
npm run build
```

Backend:
```bash
cd backend
pytest
```

---

## Environment Variables

Copy `.env.example` to `.env` in both `frontend/` and `backend/`. Never commit real secrets.

- `frontend/.env.example`: `VITE_API_BASE_URL`, optional future `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
- `backend/.env.example`: `APP_ENV`, `CORS_ORIGINS`, and server-side placeholders for `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and email provider keys.

---

## Planned Architecture (Subsequent Phases)

- **Developer-initiated workflow**: Paste client message → AI requirement extraction (`EvidenceTrace`, `ScopeGuard`, `ConflictDetect`, `Feasibility Check`, Readiness Score) → Adaptive client questionnaire → Synchronised responses → Editable brief, `ScopeLock`, and `ScopeDiff`.
- **Client-initiated workflow**: Permanent public BriefReady developer profile → Direct project submission or external contact links → AI-generated questionnaire → Structured enquiry in the developer workspace.
