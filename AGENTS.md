# Agent / contributor context

Project: **Click Marketing Tools** — multi-tenant, white-label SaaS for visa, immigration and overseas-recruitment agencies (mainly Bangladesh).
Full product brief: `docs/build-prompts.md` (Steps 0–12). Build one step at a time and check its acceptance list.

Architecture (agreed with the owner):
- **Python (FastAPI) owns the business logic and API** — `backend/cmt/`, served on Vercel as a Python function (`api/index.py`, routes under `/api/py/*`).
- **Next.js (App Router, TypeScript, Tailwind) renders the UI** — marketing site, tenant portal, admin. It reads dynamic data from the Python API; nothing (prices, menus, plans) is hard-coded.
- **Supabase** — Postgres + Auth + Storage + RLS + pgvector. Schema in `supabase/migrations`, seed in `supabase/seed.sql`.

Non-negotiables: every tenant table has `tenant_id` + RLS; tenant resolved on the server from the host, never from the client;
service-role key only in the Python API; money in integer minor units + currency; UTC in DB, Asia/Dhaka for display;
bn (default) + en for every user-facing string; audit_logs for important actions; no "guaranteed visa" claims.

Git: work on branches and open PRs; never push to `main`.
