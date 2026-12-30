# Click Marketing Tools — A to Z setup (plug and play)

Everything below is checked live in **Super admin → Setup & environment** (`/admin/system`): a readiness score, every key (set / missing, never the value), each database migration, and the URLs to paste into outside services.

## 1. Database (Supabase)
1. Open the SQL editor: https://supabase.com/dashboard/project/kyonfdjhulqeshteluzk/sql/new
2. Run every file in `supabase/migrations` in order (`…000001` → `…000012`). Each is safe to run once; 12 is also safe to re-run.
3. Make yourself platform admin (one time):
   ```sql
   insert into public.platform_admins (user_id) select id from auth.users where email = 'YOUR_EMAIL' on conflict do nothing;
   ```
4. Auth → URL configuration: Site URL `https://clickmarketingtools.com`; Redirect URLs `https://clickmarketingtools.com/auth/callback` and `https://*.clickmarketingtools.com/auth/callback`.

## 2. Vercel
1. Project → Settings → Environment Variables: add everything from `.env.example` that you have (Production + Preview).
2. Domains: add `clickmarketingtools.com`, `www.clickmarketingtools.com` and the wildcard `*.clickmarketingtools.com` (wildcard needs the domain's nameservers on Vercel: ns1.vercel-dns.com / ns2.vercel-dns.com).
3. Redeploy. Open `/admin/system` — fix whatever is amber.

## 3. Connections (each turns on when its keys are set)
| What | Where to get it | Variables | Paste back |
|---|---|---|---|
| Email codes | Resend / Brevo → SMTP, entered in Supabase → Auth → SMTP | `SMTP_CONFIGURED=1` | — |
| TY AI | platform.openai.com → API keys | `OPENAI_API_KEY` | — |
| Voice AI | dashboard.vapi.ai → API keys, Phone numbers | `VAPI_API_KEY`, `VAPI_PHONE_NUMBER_ID`, `VAPI_PUBLIC_KEY`, `VAPI_WEBHOOK_SECRET` | Vapi → Organization → Server URL = `https://<domain>/api/py/voice/webhook` (+ the same secret) |
| Payments | SSLCommerz merchant panel | `SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWORD`, `SSLCZ_SANDBOX` | IPN URL = `https://<domain>/api/py/payments/sslcommerz/ipn` |
| SMS | bulksmsbd.net | `SMS_API_KEY`, `SMS_SENDER_ID` | — |
| Server key | Supabase → API keys → Secret | `SUPABASE_SECRET_KEY` | — |

## 4. Voice AI end to end
- **Agency side** (portal → Call center → Voice agent studio): pick a template (Receptionist, Lead follow-up, Payment reminder, File update, Visa info), choose language (Bangla / Banglish / English) and a Bangla voice, write the agency knowledge, add a transfer number, then **Test call** to their own phone. Choose who answers the phone line and the website voice button.
- **Platform side** (admin → Voice AI): buy/import a number in Vapi, copy its *Phone number ID*, paste it on the agency's row → Connect. Inbound calls to that number are answered by the agency's chosen agent.
- **During calls** the agent can save the caller as a CRM lead (staff get a notification), read the live visa checklist, and transfer to a human.
- **After calls** the webhook writes status, duration, AI summary, transcript and recording into the Call log.
- Campaigns: queue leads / clients with dues → **Start queued calls**.

## 5. How an agency's website connects to its portal
1. **Built-in website** (portal → Website): edit, Publish. Lives at `https://<slug>.clickmarketingtools.com` (or `/portal/<slug>`). Its contact form, visa check and voice button already post into the portal.
2. **Own website** (WordPress, Wix, any HTML): paste the snippets shown on the portal's Website page —
   - Lead form: `<script src="https://<domain>/embed/leads.js" data-key="API_KEY"></script>`
   - Visa check: `<script src="https://<domain>/embed/visa-check.js" data-slug="<slug>" async></script>`
   - Voice AI button: `<script src="https://<domain>/embed/voice.js" data-slug="<slug>" defer></script>`
3. **API** (developers, Zapier, Facebook Lead Ads): `POST https://<domain>/api/py/public/leads` with header `X-API-Key` (keys: portal → Integrations).
4. **Own domain for the built-in site**: CNAME `www` → `cname.vercel-dns.com`, then add the domain in Vercel (platform team).

Flow: website visitor → **Leads (CRM)** + staff notification → AI voice / TY AI follow-up → becomes a client → customer logs in at `<site>/login` to track files, documents and payments.

## 6. Local development
```bash
cp .env.example .env.local && cp .env.example .env
npm install && pip install -r requirements.txt
npm run dev        # Next.js on :3000 + Python API on :8000
```
