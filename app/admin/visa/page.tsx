import { VisaChecklistEditor } from "@/components/visa/VisaChecklistEditor";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { fmtDate, getAdmin } from "@/lib/admin";
import type { VisaConfig } from "@/lib/visa";

export const dynamic = "force-dynamic";
export const metadata = { title: "Visa check · Super admin" };
type C = { id: string; full_name: string; destination_country: string; visa_type: string; score: number; source: string; created_at: string; tenants: unknown };

/** The master visa checklist every agency's visa check uses, and the latest checks across the platform. */
export default async function Visa() {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const [{ data: cfg }, { data: ck }] = await Promise.all([
    a.sb.rpc("visa_check_config"),
    a.sb.from("visa_assessments").select("id,full_name,destination_country,visa_type,score,source,created_at,tenants(name)").order("created_at", { ascending: false }).limit(20),
  ]);
  const checks = (ck ?? []) as C[];
  return (
    <AdminShell active="visa" email={a.email} title="Visa check" sub="One checklist for every agency's client portal, website and embeds.">
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-5"><h2 className="mb-4 font-bold">Master checklist</h2><VisaChecklistEditor initial={(cfg ?? null) as VisaConfig | null} /></section>
        <section className="card p-5">
          <h2 className="font-bold">Latest checks</h2>
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {checks.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0"><b className="block truncate">{c.full_name}</b>
                  <span className="text-xs text-slate-500">{(c.tenants as { name?: string } | null)?.name} · {c.destination_country} / {c.visa_type} · {c.source} · {fmtDate(c.created_at)}</span></span>
                <span className={`badge ${c.score >= 75 ? "badge-ok" : c.score >= 50 ? "badge-warn" : "badge-bad"}`}>{c.score}/100</span>
              </li>
            ))}
            {!checks.length && <li className="py-3 text-sm text-slate-500">No visa checks yet.</li>}
          </ul>
        </section>
      </div>
    </AdminShell>
  );
}
