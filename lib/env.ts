// Every environment variable the platform uses, grouped by what it switches on. Server-only (reads process.env).
// Values are never shown: the admin "Setup & environment" page only says set / missing.
export type EnvVar = { name: string; required: boolean; hint: string; public?: boolean };
// Keys that can be pasted in the admin (everything except build-time public values and the server key the store itself needs).
const NOT_VAULTABLE = new Set(["SUPABASE_SECRET_KEY"]);
export const vaultable = (v: EnvVar) => !v.public && !NOT_VAULTABLE.has(v.name);
export type EnvGroup = { key: string; title: string; powers: string; where: string; vars: EnvVar[] };

export const ENV_GROUPS: EnvGroup[] = [
  { key: "core", title: "Core (database & domain)", powers: "Sign-in, every portal, all data", where: "Supabase → Project settings → API keys",
    vars: [
      { name: "NEXT_PUBLIC_SUPABASE_URL", required: true, public: true, hint: "https://<ref>.supabase.co" },
      { name: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", required: true, public: true, hint: "sb_publishable_…" },
      { name: "SUPABASE_SECRET_KEY", required: true, hint: "sb_secret_… — webhooks, payment auto-approval, voice call logs" },
      { name: "NEXT_PUBLIC_ROOT_DOMAIN", required: true, public: true, hint: "clickmarketingtools.com (agency portals at <slug>.<domain>)" },
      { name: "PUBLIC_APP_URL", required: false, hint: "https://clickmarketingtools.com — used in webhook URLs" },
    ] },
  { key: "email", title: "Email (verification codes)", powers: "Sign-up / sign-in codes, password reset", where: "Resend or Brevo → SMTP, pasted into Supabase → Auth → SMTP",
    vars: [{ name: "SMTP_CONFIGURED", required: true, hint: "set to 1 after adding SMTP in Supabase" }] },
  { key: "ai", title: "AI (TY AI assistant)", powers: "TY AI chat, training on documents, smart replies", where: "platform.openai.com → API keys",
    vars: [
      { name: "OPENAI_API_KEY", required: true, hint: "sk-…" },
      { name: "OPENAI_MODEL", required: false, hint: "gpt-4o-mini (default)" },
    ] },
  { key: "voice", title: "Voice AI (ElevenLabs + Vonage SIP)", powers: "AI phone calls, inbound numbers, website voice button, call logs", where: "elevenlabs.io → Agents → Phone numbers (import Vonage SIP number) & Settings → Webhooks",
    vars: [
      { name: "ELEVENLABS_API_KEY", required: true, hint: "ElevenLabs API key" },
      { name: "ELEVENLABS_PHONE_NUMBER_ID", required: true, hint: "Phone number id of the imported Vonage SIP number" },
      { name: "ELEVENLABS_WEBHOOK_SECRET", required: true, hint: "HMAC secret of the post-call webhook" },
      { name: "ELEVENLABS_TOOL_SECRET", required: false, hint: "Any long random text; protects the lead-saving tool" },
      { name: "ELEVENLABS_TTS_MODEL", required: false, hint: "TTS model id that supports Bengali" },
      { name: "ELEVENLABS_LLM", required: false, hint: "gpt-4o-mini (default)" },
    ] },
  { key: "payments", title: "Online payments (SSLCommerz)", powers: "Card, bKash, Nagad checkout with auto-activation", where: "SSLCommerz merchant panel",
    vars: [
      { name: "SSLCZ_STORE_ID", required: true, hint: "Store ID" },
      { name: "SSLCZ_STORE_PASSWORD", required: true, hint: "Store password" },
      { name: "SSLCZ_SANDBOX", required: false, hint: "1 = test mode, 0 = live" },
    ] },
  { key: "sms", title: "SMS (BulkSMSBD)", powers: "SMS alerts to clients and staff", where: "bulksmsbd.net → API",
    vars: [
      { name: "SMS_API_KEY", required: true, hint: "API key" },
      { name: "SMS_SENDER_ID", required: true, hint: "Approved sender id" },
      { name: "SMS_PROVIDER", required: false, hint: "bulksmsbd (default)" },
    ] },
];

export const VAULT_NAMES: string[] = ENV_GROUPS.flatMap((g) => g.vars.filter(vaultable).map((v) => v.name));

export type EnvStatus = Omit<EnvGroup, "vars"> & { ready: boolean; missing: string[]; vars: (EnvVar & { set: boolean; source: "vercel" | "app" | null; pasteable: boolean })[] };

/** Set / missing for every key. `vault` = keys pasted in the admin (see lib/vault.ts). */
export function envStatus(vault: Record<string, string> = {}): EnvStatus[] {
  return ENV_GROUPS.map((g) => {
    const vars = g.vars.map((v) => {
      const inEnv = !!(process.env[v.name] ?? "").trim();
      const inApp = vaultable(v) && !!(vault[v.name] ?? "").trim();
      return { ...v, set: inEnv || inApp, source: inEnv ? ("vercel" as const) : inApp ? ("app" as const) : null, pasteable: vaultable(v) };
    });
    const missing = vars.filter((v) => v.required && !v.set).map((v) => v.name);
    return { ...g, vars, missing, ready: missing.length === 0 };
  });
}
