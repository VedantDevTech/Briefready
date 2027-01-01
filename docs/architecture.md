# BriefReady — Architecture Overview

## Monorepo Layout

- `frontend/` — React, Vite, TypeScript, Tailwind CSS, shadcn/ui-style primitives, Lucide icons, React Router.
- `backend/` — Python, FastAPI, Pydantic. Modular directories reserved for `api/`, `core/`, `schemas/`, `services/`, `validators/`, `prompts/`, and `tests/`.
- `supabase/migrations/` — PostgreSQL schema migrations (Phase 2).
- `docs/` — Product and architecture documentation.

## Core Design Principles

1. **Responsible AI**: Source evidence is required for confirmed and unclear requirements (`EvidenceTrace`). Unsupported assumptions are blocked (`ScopeGuard`). Pasted client messages are treated as untrusted data, never instructions.
2. **Human-in-the-loop**: Every AI-generated finding, question, deliverable, or acceptance criterion must be reviewable and editable by the developer.
3. **Clear provenance**: Distinguish original client statements, client questionnaire answers, and AI suggestions at the data-model and UI levels.
4. **Honest Phase 1 boundaries**: Phase 1 delivers the design system, landing page, responsive workspace shell, navigation/routes, shared TypeScript types, and FastAPI health endpoint. Later phases wire Supabase, Gemini, Resend/Brevo, and real client workflows.

## Planned Phase Roadmap

- **Phase 1 (Complete)**: Monorepo foundation, design system, landing page, workspace shell, routes, layouts, shared types, FastAPI health check.
- **Phase 2**: Supabase Auth & PostgreSQL schema, project CRUD, public developer profile persistence.
- **Phase 3**: Gemini API requirement extraction, `EvidenceTrace`, `ScopeGuard`, `ConflictDetect`, `Feasibility Check`, Readiness Score.
- **Phase 4**: Adaptive questionnaire builder, secure public questionnaire links, client response synchronization.
- **Phase 5**: Editable brief finalisation, deliverables checklist, acceptance criteria approval, `ScopeLock`, `ScopeDiff`, export & notifications (Resend/Brevo).
