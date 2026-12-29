# Environment & connections

Everything is built and waiting. Each connection switches on the moment its keys are added in
**Vercel → Project → Settings → Environment Variables** (then redeploy). `/admin` shows a live
"Connections" panel with what's connected and which variable is still missing.

| Connection | What it powers | Variables | Where to get them |
|---|---|---|---|
| Supabase (done) | Database, auth, storage, realtime | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (built in as defaults) | Supabase → Settings → API |
| Server key | Payment webhooks auto-activate plans, server writes | `SUPABASE_SECRET_KEY` | Supabase → Settings → API keys (secret) |
| Email codes | 6-digit sign-up codes | set SMTP inside Supabase (Auth → SMTP), then `SMTP_CONFIGURED=1` | Resend / Brevo / Google Workspace SMTP |
| AI Guide | Portal assistant (bn/en) | `OPENAI_API_KEY`, optional `OPENAI_MODEL` (default gpt-4o-mini) | platform.openai.com |
| Voice calls | AI call center dialing | `VAPI_API_KEY`, `VAPI_PHONE_NUMBER_ID` | vapi.ai (buy/import a number) |
| Online payment | Card / bKash / Nagad checkout, auto-approval | `SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWORD`, `SSLCZ_SANDBOX=1` (0 for live), `SUPABASE_SECRET_KEY` | sslcommerz.com merchant panel |
| SMS | SMS notifications | `SMS_PROVIDER=bulksmsbd`, `SMS_API_KEY`, `SMS_SENDER_ID` | bulksmsbd.net |
| Domain | Agency subdomains | `NEXT_PUBLIC_ROOT_DOMAIN=clickmarketingtools.com` + add apex, `www`, `admin`, `*.` in Vercel Domains | Vercel → Domains (wildcard needs Vercel nameservers) |

Until a connection is live the app explains it instead of failing: AI Guide says it isn't switched on,
checkout falls back to bKash/bank transaction ID, the call center queues calls, sign-up skips the code.

Speed: the site runs in Vercel region `icn1` (Seoul) next to Supabase (`ap-northeast-2`).
