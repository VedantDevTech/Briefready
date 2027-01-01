# BriefReady — Deployment, Infrastructure & Operations Guide

This guide holds the operational, CI/CD, DNS, and troubleshooting details moved out of the main README to keep the project overview concise and judge-friendly.

## Production Resources (Microsoft Azure Free Tier)

| Resource | Name | SKU / Plan | Region | URL / Endpoint |
|---|---|---|---|---|
| **Resource Group** | `briefready-rg` | Azure for Students | — | — |
| **Frontend** | `briefready-web` | Static Web Apps `Free` | East Asia | `https://briefready.vedantai.me` (default: `kind-cliff-0e3ccf800.3.azurestaticapps.net`) |
| **Backend** | `briefready-api-vd` | App Service Linux `F1 Free` | India South Central | `https://briefready-api-vd.azurewebsites.net` |
| **Database & Auth** | Supabase | Free project | Managed | Migrations `000001`–`000007` applied & RLS verified |
| **DNS & TLS** | Namecheap Advanced DNS | `CNAME` record | Global | Free managed HTTPS certificate on Azure Static Web Apps |

**Estimated Azure monthly cost:** `$0.00 / month` (Free SKUs only).

> **Note on Backend Region:** `briefready-api-vd` was moved from `eastasia` to `indiasouthcentral` (`briefready-plan-in`) because Google Gemini API rejected calls originating from Hong Kong (`eastasia`).

## Startup & Environment Configuration

### Backend (`briefready-api-vd`)
- **Runtime:** Python `3.12`
- **Startup command:** `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`
- **Required App Settings (server-side only):**
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `GEMINI_API_KEY`
  - `GEMINI_MODEL=gemini-3.5-flash-lite`
  - `CORS_ORIGINS=https://briefready.vedantai.me,https://kind-cliff-0e3ccf800.3.azurestaticapps.net,http://localhost:5173,http://127.0.0.1:5173`
  - `EMAIL_PROVIDER=resend`
  - `RESEND_API_KEY`
  - `NOTIFICATION_FROM_EMAIL`

### Frontend (`briefready-web`)
Build-time public variables only (never place secret keys here):
- `VITE_API_BASE_URL=https://briefready-api-vd.azurewebsites.net/api`
- `VITE_PUBLIC_APP_URL=https://briefready.vedantai.me`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Copy `frontend/staticwebapp.config.json` into `frontend/dist/` before deploying so React Router SPA fallback works on direct routes (`/demo`, `/demo/q/:token`, `/p/:username`, `/q/:token`, `/brief/:briefId`, `/app`).

## GitHub Actions CI/CD Setup

Workflow files are committed at:
- `.github/workflows/azure-static-web-apps.yml`
- `.github/workflows/azure-app-service-backend.yml`

To enable automatic push-to-deploy in GitHub Settings → Secrets and variables → Actions, configure:
- **Secrets:** `AZURE_STATIC_WEB_APPS_API_TOKEN`, `AZURE_WEBAPP_PUBLISH_PROFILE`, `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- **Variable:** `AZURE_WEBAPP_NAME=briefready-api-vd`

Until those secrets are populated, deployments are executed directly using `az webapp deploy` and `@azure/static-web-apps-cli`.

## Operational Notes & Troubleshooting

- **Free-Tier Cold Starts:** Linux F1 App Service sleeps after inactivity. The frontend fires a non-blocking background `/api/health` warm-up on load; optional 5-minute UptimeRobot monitoring of `/api/health` keeps the API warm.
- **Email Delivery Restrictions:** Resend is configured with `onboarding@resend.dev`. External recipients require verifying a custom sending domain in Resend.
- **Rate Limiting:** `SlidingWindowRateLimiter` operates in memory per worker; multi-replica deployments should use Redis.
- **Frontend Bundle Advisory:** Vite reports a minor chunk-size advisory on the main vendor/app bundle (`~498 kB` minified); heavy pages and `StructuredBriefView` are already lazy-loaded.
- **Supabase Migration `000007`:** Guest demo persistence uses isolated tables (`guest_demo_questionnaires`, `guest_demo_responses`) with RLS enabled and `anon`/`authenticated` revoked; cleanup RPC `prune_expired_guest_demo_records()` runs via `service_role`.
- **Full QA Evidence:** See [`docs/testing-and-qa.md`](testing-and-qa.md).
