# Click Marketing Tools

White-label, multi-tenant software for visa and recruitment agencies: a public website, an automatic branded portal per agency (`<slug>.clickmarketingtools.com`), a service marketplace, and an AI Guide.

**Stack:** Python (FastAPI) for business logic and the API · Next.js 15 + TypeScript + Tailwind for UI · Supabase (Postgres, Auth, RLS, pgvector) · Vercel.

## Layout

```
api/index.py                 Vercel Python entry (all /api/py/* requests)
backend/cmt/                 Python business logic
  api.py                     FastAPI routes: health, catalog, tenant/resolve, slugs/check, leads
  tenancy.py                 host -> surface (marketing | admin | portal | custom domain)
  slugs.py                   portal address rules + suggestions
  pricing.py                 money (minor units), yearly savings, cart totals, coupons, proration
  entitlements.py            has_service / marketplace badges / plan comparison (mirrors SQL)
  repository.py              Supabase data access, or demo data from seed.sql when no DB is configured
backend/tests/               pytest
app/[locale]/                marketing site (bn default, en) — home, pricing
app/t/[slug]/                tenant portal (white-labelled from tenant branding)
app/admin/                   platform admin (admin.<root>)
middleware.ts                host-based routing
messages/{bn,en}.json        all UI strings
supabase/migrations/         schema, RLS policies, helper + provisioning functions
supabase/seed.sql            plans, services, limits, reserved slugs, KB placeholders, demo tenant
supabase/tests/rls.test.mjs  RLS isolation + has_service + provisioning tests (embedded Postgres)
docs/build-prompts.md        full product brief (Steps 0–12)
```

## Run locally

```bash
npm install
python3 -m pip install -r requirements-dev.txt
cp .env.example .env.local && cp .env.example .env   # leave Supabase empty to use demo data
npm run dev          # Next.js on :3000 + FastAPI on :8000
```

Open http://localhost:3000 (marketing), http://demo.localhost:3000 (demo agency portal), http://admin.localhost:3000 (admin).
API docs: http://localhost:3000/api/py/docs

## Tests

```bash
npm run test:api     # Python unit + API tests
npm run test:db      # migrations + RLS isolation on embedded Postgres
npm run build        # production build (needs the API running on :8000 for static pages)
```

## Supabase

1. Create a project, then `supabase link --project-ref <ref>` and `supabase db push` (or paste the migrations into the SQL editor in order).
2. Run `supabase/seed.sql`. To create the demo tenant, first create the auth user `demo@<root-domain>` (Auth -> Users), then re-run the seed.
3. Put the URL and keys in Vercel env vars (see `.env.example`).

## Deploy (Vercel)

Import the repo, framework **Next.js**. `vercel.json` routes `/api/py/*` to the Python function. Add domains `clickmarketingtools.com`, `www.`, `admin.` and the wildcard `*.clickmarketingtools.com` (wildcards need Vercel nameservers). Set env vars from `.env.example`.

## Progress against the brief

- [x] Step 0 — master context (`AGENTS.md`)
- [x] Step 1 — schema, RLS, helpers (`has_service`, `current_tenant_role`), idempotent provisioning, seed, RLS tests
- [~] Step 2 — home + pricing (dynamic, bn/en); remaining pages, legal, SEO next
- [~] Step 4 — host routing + white-label portal shell; status handling + custom domains next
- [ ] Steps 3, 5–12
