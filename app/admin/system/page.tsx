import { CheckCircle2, CircleDashed, Copy, Database, ExternalLink, Link2, Rocket } from "lucide-react";
import { headers } from "next/headers";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { CopyField } from "@/components/admin/CopyField";
import { SecretInput } from "@/components/admin/SecretInput";
import { getAdmin } from "@/lib/admin";
import { envStatus } from "@/lib/env";
import { readVault } from "@/lib/vault";

export const dynamic = "force-dynamic";
export const metadata = { title: "Setup & environment · Super admin" };

const SQL = "https://supabase.com/dashboard/project/kyonfdjhulqeshteluzk/sql/new";
const MIGRATIONS: { n: string; label: string }[] = [
  { n: "01–09", label: "Core, billing, websites, call center" },
  { n: "10", label: "TY AI (skills & agents)" },
  { n: "11", label: "Visa check" },
  { n: "12", label: "Voice AI pro" },
];

/** One screen that says whether the platform is ready to go live: database, every key, webhook URLs to paste, and the go-live steps. */
export default async function SystemPage() {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const origin = process.env.PUBLIC_APP_URL || `https://${host}`;
  const groups = envStatus(await readVault());
  const probes = await Promise.all([
    a.sb.from("call_agents").select("id", { head: true, count: "exact" }),
    a.sb.from("ai_agents").select("id", { head: true, count: "exact" }),
    a.sb.from("visa_assessments").select("id", { head: true, count: "exact" }),
    a.sb.from("call_agents").select("el_agent_id", { head: true, count: "exact" }),
  ]);
  const db = MIGRATIONS.map((m, i) => ({ ...m, ok: !probes[i]?.error }));
  const readyGroups = groups.filter((g) => g.ready).length;
  const dbOk = db.filter((d) => d.ok).length;
  const score = Math.round(((readyGroups + dbOk) / (groups.length + db.length)) * 100);
  const hooks: [string, string, string][] = [
    ["ElevenLabs post-call webhook", `${origin}/api/py/voice/webhook`, "ElevenLabs → Agents → Settings → Webhooks: add this URL with HMAC, turn on transcription + call-initiation-failure, copy the secret into ELEVENLABS_WEBHOOK_SECRET."],
    ["Vonage SIP → ElevenLabs", "sip:sip.rtc.elevenlabs.io:5060;transport=tcp", "Vonage SIP trunk inbound destination. Then in ElevenLabs → Phone numbers → Import from SIP trunk, enter the Vonage number + SIP domain/credentials and copy its phone number id."],
    ["SSLCommerz IPN URL", `${origin}/api/py/payments/sslcommerz/ipn`, "Paste in the SSLCommerz merchant panel → IPN settings."],
    ["Supabase Auth redirect", `${origin}/auth/callback`, "Add in Supabase → Auth → URL configuration → Redirect URLs (also https://*.<your-domain>/auth/callback)."],
    ["Lead API for any website", `${origin}/api/py/public/leads`, "POST with header X-API-Key (agencies create keys in Integrations)."],
  ];
  const steps: [string, boolean][] = [
    ["Run every SQL migration in Supabase (01 → 12)", dbOk === db.length],
    ["Add the Supabase secret key in Vercel", !!groups.find((g) => g.key === "core")?.ready],
    ["Connect SMTP (Resend/Brevo) in Supabase and set SMTP_CONFIGURED=1", !!groups.find((g) => g.key === "email")?.ready],
    ["Add OpenAI key for TY AI", !!groups.find((g) => g.key === "ai")?.ready],
    ["Import the Vonage SIP number into ElevenLabs, add ElevenLabs keys, add the post-call webhook", !!groups.find((g) => g.key === "voice")?.ready],
    ["Add SSLCommerz store and paste the IPN URL", !!groups.find((g) => g.key === "payments")?.ready],
    ["Add BulkSMSBD key and sender id", !!groups.find((g) => g.key === "sms")?.ready],
    ["Point the domain + wildcard (*.domain) to Vercel", host.endsWith(process.env.NEXT_PUBLIC_ROOT_DOMAIN || "clickmarketingtools.com")],
  ];
  return (
    <AdminShell active="system" email={a.email} title="Setup & environment" sub="Everything the platform needs to run, checked live. Values are never shown — only set or missing.">
      <section className="card relative overflow-hidden p-6">
        <div className="flex flex-wrap items-center gap-6">
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(var(--brand) ${score * 3.6}deg, var(--tint) 0deg)` }}>
            <div className="flex h-[92px] w-[92px] flex-col items-center justify-center rounded-full bg-[var(--panel)]"><b className="text-3xl font-extrabold">{score}%</b><span className="text-[11px] text-slate-500">ready</span></div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-lg font-bold"><Rocket className="h-5 w-5 text-brand" />Go-live readiness</p>
            <p className="mt-1 text-sm text-slate-500">{readyGroups} of {groups.length} connections ready · {dbOk} of {db.length} database migrations found. Paste each key below — it&apos;s stored privately and goes live within a minute, no redeploy. Keys already set in Vercel are used as they are.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href="https://vercel.com/dashboard" target="_blank" rel="noreferrer" className="btn btn-ghost !py-2 text-sm"><ExternalLink className="h-4 w-4" />Vercel</a>
              <a href={SQL} target="_blank" rel="noreferrer" className="btn btn-ghost !py-2 text-sm"><Database className="h-4 w-4" />Supabase SQL editor</a>
              <a href="https://elevenlabs.io/app/agents" target="_blank" rel="noreferrer" className="btn btn-ghost !py-2 text-sm"><ExternalLink className="h-4 w-4" />ElevenLabs</a>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="font-bold">Connections & keys</h2>
          <div className="stagger mt-4 grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <div key={g.key} className={`rounded-2xl border p-4 ${g.ready ? "border-emerald-500/30 bg-emerald-500/5" : "border-[var(--line)] bg-[var(--tint)]"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="font-semibold">{g.title}</p><p className="text-xs text-slate-500">{g.powers}</p></div>
                  <span className={`badge ${g.ready ? "badge-ok" : "badge-warn"}`}>{g.ready ? "Ready" : `${g.missing.length} missing`}</span>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {g.vars.map((v) => (
                    <li key={v.name} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      {v.set ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" /> : <CircleDashed className={`h-3.5 w-3.5 shrink-0 ${v.required ? "text-amber-500" : "text-slate-400"}`} />}
                      <code className="font-mono">{v.name}</code>{!v.required && <span className="text-slate-400">optional</span>}
                      {v.source === "app" && <span className="badge badge-ok !px-1.5 !py-0 text-[10px]">saved here</span>}
                      {v.pasteable ? <SecretInput name={v.name} isSet={v.set} source={v.source} /> : !v.set && <span className="text-[11px] text-slate-500">add in Vercel</span>}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11px] text-slate-500">Get it: {g.where}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-bold">Database</h2>
          <ul className="mt-4 space-y-2">
            {db.map((d) => (
              <li key={d.n + d.label} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--tint)] px-3 py-2.5 text-sm">
                <span className="min-w-0"><b className="font-mono text-xs text-slate-500">{d.n}</b> <span>{d.label}</span></span>
                <span className={`badge ${d.ok ? "badge-ok" : "badge-bad"}`}>{d.ok ? "Installed" : "Run it"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Missing? Open the SQL editor, paste the file from supabase/migrations and click Run.</p>
          <h2 className="mt-6 font-bold">Go-live checklist</h2>
          <ol className="mt-3 space-y-2">
            {steps.map(([s, done], i) => (
              <li key={s} className="flex items-start gap-2.5 text-sm">
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${done ? "bg-emerald-500 text-white" : "bg-[var(--tint)] text-slate-500"}`}>{done ? "✓" : i + 1}</span>
                <span className={done ? "text-slate-500 line-through" : ""}>{s}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="flex items-center gap-2 font-bold"><Link2 className="h-4 w-4 text-brand" />URLs to paste into outside services</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {hooks.map(([t, url, how]) => (
            <div key={t} className="rounded-2xl border border-[var(--line)] bg-[var(--tint)] p-4">
              <p className="text-sm font-semibold">{t}</p>
              <CopyField value={url} />
              <p className="mt-2 text-xs text-slate-500">{how}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500"><Copy className="h-3.5 w-3.5" />Full A–Z guide: docs/SETUP.md in the repository.</p>
      </section>
    </AdminShell>
  );
}
