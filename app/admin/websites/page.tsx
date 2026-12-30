import { ExternalLink, Globe, KeyRound, MousePointerClick } from "lucide-react";
import Link from "next/link";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agency websites · Super admin" };
type Site = { tenant_id: string; published: boolean; template: string; updated_at: string; tenants: { name: string; slug: string; status: string } | null };

/** Every agency's website: published or not, leads it brought in, API keys for outside sites. */
export default async function Websites({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const show = (await searchParams).show === "published" ? "published" : "all";
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const [{ data: st }, { data: ld }, { data: keys }] = await Promise.all([
    a.sb.from("tenant_sites").select("tenant_id,published,template,updated_at,tenants(name,slug,status)").order("updated_at", { ascending: false }).limit(1000),
    a.sb.from("crm_leads").select("tenant_id,source").gte("created_at", month.toISOString()).in("source", ["website", "api", "voice_ai", "embed"]).limit(20000),
    a.sb.from("tenant_api_keys").select("tenant_id,revoked_at"),
  ]);
  const leads = new Map<string, number>(); let webLeads = 0;
  for (const l of (ld ?? []) as { tenant_id: string }[]) { leads.set(l.tenant_id, (leads.get(l.tenant_id) ?? 0) + 1); webLeads += 1; }
  const keyCount = new Map<string, number>();
  for (const k of (keys ?? []) as { tenant_id: string; revoked_at: string | null }[]) if (!k.revoked_at) keyCount.set(k.tenant_id, (keyCount.get(k.tenant_id) ?? 0) + 1);
  const all = (st ?? []) as unknown as Site[];
  const sites = show === "published" ? all.filter((s) => s.published) : all;
  const published = all.filter((s) => s.published).length;
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "clickmarketingtools.com";
  return (
    <AdminShell active="websites" email={a.email} title="Agency websites" sub="Built-in agency sites and outside sites connected by API key or embed."
      actions={<div className="flex gap-2">{(["all", "published"] as const).map((s) => <Link key={s} href={s === "all" ? "/admin/websites" : "/admin/websites?show=published"} className={`badge !px-3 !py-1.5 ${show === s ? "badge-lock" : "badge-muted"}`}>{s === "all" ? "All" : "Published"}</Link>)}</div>}>
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([[Globe, "Sites", all.length], [ExternalLink, "Published", published], [MousePointerClick, "Web leads this month", webLeads], [KeyRound, "Active API keys", [...keyCount.values()].reduce((n, v) => n + v, 0)]] as [typeof Globe, string, number][]).map(([I, l, v]) => (
          <div key={l} className="kpi"><div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{l}</p><I className="h-4 w-4 text-brand" /></div><p className="text-gradient mt-2 text-3xl font-extrabold">{v}</p></div>
        ))}
      </div>
      <section className="card mt-6 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-pro">
            <thead><tr><th>Agency</th><th>Status</th><th>Template</th><th>Leads (month)</th><th>API keys</th><th>Address</th></tr></thead>
            <tbody>
              {sites.map((s) => (
                <tr key={s.tenant_id}>
                  <td className="font-semibold">{s.tenants?.name ?? "—"}<span className="block text-xs font-normal text-slate-500">{s.tenants?.slug}</span></td>
                  <td><span className={`badge ${s.published ? "badge-ok" : "badge-muted"}`}>{s.published ? "Published" : "Draft"}</span></td>
                  <td className="capitalize">{s.template}</td>
                  <td>{leads.get(s.tenant_id) ?? 0}</td>
                  <td>{keyCount.get(s.tenant_id) ?? 0}</td>
                  <td>{s.tenants?.slug && <a href={`/portal/${s.tenants.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">{s.tenants.slug}.{root}<ExternalLink className="h-3 w-3" /></a>}</td>
                </tr>
              ))}
              {!sites.length && <tr><td colSpan={6} className="text-center text-slate-500">No websites yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
