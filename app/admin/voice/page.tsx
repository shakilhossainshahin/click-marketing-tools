import { Bot, Clock, Globe2, PhoneCall, PhoneIncoming, Sparkles } from "lucide-react";
import Link from "next/link";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { VoiceLineEditor } from "@/components/admin/VoiceLineEditor";
import { fmtDate, getAdmin } from "@/lib/admin";
import { envStatus } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Voice AI · Super admin" };
type Tel = { tenant_id: string; provider: string | null; from_number: string | null; status: string; phone_number_id?: string | null; widget_enabled?: boolean };
type Call = { tenant_id: string; duration_sec: number | null; status: string; direction: string; outcome: string | null };
type Recent = { id: string; phone: string; status: string; direction: string; duration_sec: number | null; created_at: string; summary: string | null; tenants: { name: string; slug: string } | null; call_agents: { name: string } | null };

/** Voice AI across the platform: usage, which agencies have a line, connect numbers, every recent call. */
export default async function VoiceAdmin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const q = ((await searchParams).q ?? "").toLowerCase().trim();
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const [{ data: tn }, { data: tel }, { data: ag }, { data: cl }, { data: rc }] = await Promise.all([
    a.sb.from("tenants").select("id,name,slug,status").order("name").limit(1000),
    a.sb.from("telephony_settings").select("*"),
    a.sb.from("call_agents").select("tenant_id,is_active,kind"),
    a.sb.from("calls").select("tenant_id,duration_sec,status,direction,outcome").gte("created_at", month.toISOString()).limit(20000),
    a.sb.from("calls").select("id,phone,status,direction,duration_sec,created_at,summary,tenants(name,slug),call_agents(name)").order("created_at", { ascending: false }).limit(12),
  ]);
  const tels = new Map(((tel ?? []) as Tel[]).map((t) => [t.tenant_id, t]));
  const agents = new Map<string, number>();
  for (const x of (ag ?? []) as { tenant_id: string; is_active: boolean; kind: string }[]) if (x.is_active && x.kind === "ai") agents.set(x.tenant_id, (agents.get(x.tenant_id) ?? 0) + 1);
  const usage = new Map<string, { calls: number; sec: number; leads: number }>();
  let sec = 0, inbound = 0, leads = 0, done = 0;
  const calls = (cl ?? []) as Call[];
  for (const c of calls) {
    const u = usage.get(c.tenant_id) ?? { calls: 0, sec: 0, leads: 0 };
    u.calls += 1; u.sec += c.duration_sec ?? 0; if (c.outcome === "lead_captured") u.leads += 1;
    usage.set(c.tenant_id, u);
    sec += c.duration_sec ?? 0; if (c.direction === "inbound") inbound += 1; if (c.outcome === "lead_captured") leads += 1; if (c.status === "completed") done += 1;
  }
  const voiceEnv = envStatus().find((g) => g.key === "voice")!;
  const tenants = ((tn ?? []) as { id: string; name: string; slug: string; status: string }[])
    .filter((t) => !q || t.name.toLowerCase().includes(q) || t.slug.includes(q))
    .sort((x, y) => (usage.get(y.id)?.calls ?? 0) - (usage.get(x.id)?.calls ?? 0) || (agents.get(y.id) ?? 0) - (agents.get(x.id) ?? 0));
  const lines = [...tels.values()].filter((t) => t.status === "connected").length;
  const kpis: [typeof Bot, string, string | number, string][] = [
    [PhoneCall, "Calls this month", calls.length, `${done} completed`],
    [Clock, "Talk minutes", Math.round(sec / 60), "All agencies, this month"],
    [PhoneIncoming, "Inbound & web calls", inbound, `${leads} leads captured by AI`],
    [Globe2, "Lines connected", lines, `${[...agents.keys()].length} agencies with AI agents`],
  ];
  return (
    <AdminShell active="voice" email={a.email} title="Voice AI" sub="AI phone agents across every agency — usage, numbers and calls.">
      {!voiceEnv.ready && (
        <div className="card neon-ring mb-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm"><b>ElevenLabs isn&apos;t connected yet.</b> <span className="text-slate-500">Agencies can build and preview agents; calls start once {voiceEnv.missing.join(", ")} {voiceEnv.missing.length > 1 ? "are" : "is"} set in Vercel.</span></p>
          <Link href="/admin/system" className="btn btn-primary !py-2 text-sm"><Sparkles className="h-4 w-4" />Open setup</Link>
        </div>
      )}
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(([I, l, v, h]) => (
          <div key={l} className="kpi">
            <div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{l}</p><I className="h-4 w-4 text-brand" /></div>
            <p className="text-gradient mt-2 text-3xl font-extrabold">{v}</p><p className="mt-1 text-xs text-slate-500">{h}</p>
          </div>
        ))}
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div><h2 className="font-bold">Agencies & phone lines</h2><p className="text-sm text-slate-500">Give an agency its own Vonage number (imported into ElevenLabs over SIP); incoming calls are answered by the agent the agency picks.</p></div>
          <form><input name="q" defaultValue={q} placeholder="Filter agencies…" className="field-input !w-56 !py-2 text-sm" /></form>
        </div>
        <div className="overflow-x-auto">
          <table className="table-pro">
            <thead><tr><th>Agency</th><th>AI agents</th><th>Calls / min (month)</th><th>Leads</th><th>Website voice</th><th>Phone line</th></tr></thead>
            <tbody>
              {tenants.slice(0, 200).map((t) => {
                const u = usage.get(t.id); const l = tels.get(t.id);
                return (
                  <tr key={t.id}>
                    <td><Link href={`/admin/agencies?q=${t.slug}`} className="font-semibold hover:text-brand">{t.name}</Link><span className="block text-xs text-slate-500">{t.slug}</span></td>
                    <td>{agents.get(t.id) ?? 0}</td>
                    <td>{u?.calls ?? 0} <span className="text-slate-500">/ {Math.round((u?.sec ?? 0) / 60)}m</span></td>
                    <td>{u?.leads ?? 0}</td>
                    <td><span className={`badge ${l?.widget_enabled ? "badge-ok" : "badge-muted"}`}>{l?.widget_enabled ? "On" : "Off"}</span></td>
                    <td><VoiceLineEditor tenantId={t.id} line={l ? { from_number: l.from_number, phone_number_id: l.phone_number_id ?? null, status: l.status } : null} /></td>
                  </tr>
                );
              })}
              {!tenants.length && <tr><td colSpan={6} className="text-center text-slate-500">No agencies match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card mt-6 p-5">
        <h2 className="font-bold">Latest calls</h2>
        <ul className="mt-3 divide-y divide-[var(--line-soft)]">
          {((rc ?? []) as unknown as Recent[]).map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-semibold">{c.direction === "inbound" ? <PhoneIncoming className="h-4 w-4 text-emerald-500" /> : <PhoneCall className="h-4 w-4 text-brand" />}{c.tenants?.name ?? "—"} · {c.phone}</span>
                <span className="block truncate text-xs text-slate-500">{c.call_agents?.name ?? "—"} · {fmtDate(c.created_at)}{c.duration_sec ? ` · ${Math.ceil(c.duration_sec / 60)} min` : ""}{c.summary ? ` · ${c.summary}` : ""}</span>
              </span>
              <StatusBadge s={c.status} />
            </li>
          ))}
          {!rc?.length && <li className="py-6 text-center text-sm text-slate-500">No calls yet on the platform.</li>}
        </ul>
      </section>
    </AdminShell>
  );
}
