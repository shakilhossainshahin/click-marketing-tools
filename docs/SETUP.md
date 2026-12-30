# Click Marketing Tools — A to Z setup (plug and play)

Everything below is checked live in **Super admin → Setup & environment** (`/admin/system`): a readiness score, every key (set / missing, never the value), each database migration, and the URLs to paste into outside services.

**Keys can be pasted right on that page** — they're stored privately (Supabase Storage, readable only with the server key) and go live within a minute, no redeploy. Only `SUPABASE_SECRET_KEY` and the `NEXT_PUBLIC_*` values must live in Vercel. Owner accounts become platform admins automatically on first visit to `/admin` (add more with `PLATFORM_ADMIN_EMAILS`).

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
| Voice AI | elevenlabs.io (API key, Phone numbers, Webhooks) + a Vonage number with SIP trunking | `ELEVENLABS_API_KEY`, `ELEVENLABS_PHONE_NUMBER_ID`, `ELEVENLABS_WEBHOOK_SECRET`, `ELEVENLABS_TOOL_SECRET`, `ELEVENLABS_TTS_MODEL` | ElevenLabs post-call webhook = `https://<domain>/api/py/voice/webhook` (HMAC) |
| Payments | SSLCommerz merchant panel | `SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWORD`, `SSLCZ_SANDBOX` | IPN URL = `https://<domain>/api/py/payments/sslcommerz/ipn` |
| SMS | bulksmsbd.net | `SMS_API_KEY`, `SMS_SENDER_ID` | — |
| Server key | Supabase → API keys → Secret | `SUPABASE_SECRET_KEY` | — |

## 4. Voice AI end to end (ElevenLabs + Vonage)
1. **Vonage:** buy a number and set up SIP trunking for it. Point inbound calls to `sip:sip.rtc.elevenlabs.io:5060;transport=tcp`. Note the Vonage SIP domain and the trunk username/password for outbound.
2. **ElevenLabs → Agents → Phone numbers → Import number → SIP trunk:** enter the Vonage number, the outbound address (Vonage SIP domain) and the credentials. Copy the new *phone number id* → `ELEVENLABS_PHONE_NUMBER_ID` (platform default) or paste it on an agency's row in admin → Voice AI to give that agency its own number.
3. **ElevenLabs → Agents → Settings → Webhooks:** add `https://<domain>/api/py/voice/webhook` with HMAC; enable transcription and call-initiation-failure events; copy the secret → `ELEVENLABS_WEBHOOK_SECRET`.
4. Pick a TTS model that supports Bengali in ElevenLabs and set `ELEVENLABS_TTS_MODEL` (Bangla agents need it). For a Bangla voice, agencies can paste a voice id from the ElevenLabs Voice Library in the studio.
5. **Agency side** (portal → Call center → Voice agent studio): pick a template, language and voice, write the agency knowledge, add a transfer number, **Save** (this creates/updates the ElevenLabs agent), then **Test call**. Choose who answers the phone line and the website voice button.
6. During calls the agent saves callers as CRM leads (staff notified) and reads the live visa checklist. After calls the webhook writes status, duration, summary and transcript into the Call log. Campaigns: queue leads / clients with dues → **Start queued calls**.

## 5. How an agency's website connects to its portal
1. **Built-in website** (portal → Website): edit, Publish. Lives at `https://<slug>.clickmarketingtools.com` (or `/portal/<slug>`). Its contact form, visa check and voice button already post into the portal.
2. **Own website** (WordPress, Wix, any HTML): paste the snippets shown on the portal's Website page —
   - Lead form: `<script src="https://<domain>/embed/leads.js" data-key="API_KEY"></script>`
   - Visa check: `<script src="https://<domain>/embed/visa-check.js" data-slug="<slug>" async></script>`
   - Voice AI button (ElevenLabs widget): `<script src="https://<domain>/embed/voice.js" data-slug="<slug>" defer></script>`
3. **API** (developers, Zapier, Facebook Lead Ads): `POST https://<domain>/api/py/public/leads` with header `X-API-Key` (keys: portal → Integrations).
4. **Own domain for the built-in site**: CNAME `www` → `cname.vercel-dns.com`, then add the domain in Vercel (platform team).

Flow: website visitor → **Leads (CRM)** + staff notification → AI voice / TY AI follow-up → becomes a client → customer logs in at `<site>/login` to track files, documents and payments.

## 6. Local development
```bash
cp .env.example .env.local && cp .env.example .env
npm install && pip install -r requirements.txt
npm run dev        # Next.js on :3000 + Python API on :8000
```
