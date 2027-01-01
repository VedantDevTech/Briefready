# BriefReady — Product Screenshot Gallery

This directory holds **real, unedited screenshots** captured from the live BriefReady application (`https://briefready.vedantai.me`). No fabricated mockups or placeholder stock graphics are placed here.

## Planned Screenshot Slots

| # | Filename | Route | Description |
|---|----------|-------|-------------|
| 1 | `01-landing-page.png` | `/` | Public landing page hero and workspace preview |
| 2 | `02-guest-dashboard.png` | `/demo` | Unified developer workspace shell running in Guest Mode |
| 3 | `03-ai-analysis.png` | `/demo` or `/app/new-analysis` | Confirmed, Unclear, and Missing findings with Readiness Score |
| 4 | `04-evidence-highlighting.png` | `/demo` or `/app/projects/:id` | Clickable EvidenceTrace source highlight inside original message |
| 5 | `05-questionnaire-generation.png` | `/demo` or `/app/questionnaires` | Adaptive questionnaire preview with shareable link |
| 6 | `06-visual-preference-selector.png` | `/demo` or `/q/:token` | Visual Preference Selector cards (minimalist, luxury, corporate, creative, dark, elegant) |
| 7 | `07-public-client-questionnaire.png` | `/demo/q/:token` or `/q/:token` | Client-facing responsive questionnaire (no login required) |
| 8 | `08-client-responses.png` | `/demo` or `/app/responses` | Submitted client answers with provenance tags |
| 9 | `09-editable-brief.png` | `/demo` or `/app/projects/:id` | Reconciled draft brief and interactive deliverables checklist |
| 10 | `10-scopelock-scopediff.png` | `/app/projects/:id` | Immutable ScopeLock version and ScopeDiff change comparison |
| 11 | `11-public-developer-profile.png` | `/p/:username` | Permanent public developer intake portal |

> **Honesty note:** Screenshots should be captured directly from the live production site (desktop and mobile viewports) after migration `000007` is applied in Supabase so every captured screen reflects real live state.
