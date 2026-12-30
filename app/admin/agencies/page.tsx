import { ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";
import { AgencyActions } from "@/components/admin/AdminEditors";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { fmtDate, getAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agencies · Super admin" };
type T = { id: string; name: string; slug: string; status: string; email: string | null; phone: string | null; created_at: string; trial_ends_at: string | null };
type S = { id: string; tenant_id: string; plan_code: string; status: string; current_period_end: string; created_at: string };
const STATUSES = ["all", "trial", "active", "past_due", "suspended", "cancelled"];

/** Every agency on the platform: search, filter by status, change status/plan, extend trials. */
export default async function Agencies({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const sp = await searchParams;
  const q = (sp.q ?? "").replace(/[,()%*]/g, " ").trim();
  const status = STATUSES.includes(sp.status ?? "") ? sp.status! : "all";
  let query = a.sb.from("tenants").select("id,name,slug,status,email,phone,created_at,trial_ends_at").order("created_at", { ascending: false }).limit(300);
  if (q) query = query.or(`name.ilike.%${q}%,slug.ilike.%${q}%,email.ilike.%${q}%`);
  if (status !== "all") query = query.eq("status", status);
  const [{ data: tn }, { data: sb }, { data: pl }, { data: mem }] = await Promise.all([
    query,
    a.sb.from("subscriptions").select("id,tenant_id,plan_code,status,current_period_end,created_at").order("created_at", { ascending: false }),
    a.sb.from("plans").select("code").order("sort"),
    a.sb.from("memberships").select("tenant_id").eq("status", "active"),
  ]);
  const tenants = (tn ?? []) as T[];
  const subOf = new Map<string, S>();
  for (const x of (sb ?? []) as S[]) if (!subOf.has(x.tenant_id)) subOf.set(x.tenant_id, x);
  const members = new Map<string, number>();
  for (const m of (mem ?? []) as { tenant_id: string }[]) members.set(m.tenant_id, (members.get(m.tenant_id) ?? 0) + 1);
  const plans = ((pl ?? []) as { code: string }[]).map((p) => p.code);
  const link = (st: string) => `/admin/agencies?${new URLSearchParams({ ...(q ? { q } : {}), ...(st !== "all" ? { status: st } : {}) }).toString()}`;
  return (
    <AdminShell active="agencies" email={a.email} title="Agencies" sub={`${tenants.length} shown · change status or plan, or give extra trial time`}>
      <div className="card p-4">
        <form className="flex flex-col gap-3 sm:flex-row sm:items-center" action="/admin/agencies">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={q} placeholder="Search name, slug or email" className="field-input !pl-9" />
            {status !== "all" && <input type="hidden" name="status" value={status} />}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((st) => (
              <Link key={st} href={link(st)} className={`badge capitalize !px-3 !py-1.5 ${st === status ? "badge-lock" : "badge-muted"}`}>{st.replace("_", " ")}</Link>
            ))}
          </div>
        </form>
      </div>
      <div className="card mt-4 overflow-x-auto p-2">
        <table className="table-pro min-w-[860px]">
          <thead><tr><th>Agency</th><th>Plan</th><th>Status</th><th>Team</th><th>Joined</th><th>Trial / period ends</th><th>Manage</th></tr></thead>
          <tbody>
            {tenants.map((t) => {
              const sub = subOf.get(t.id);
              return (
                <tr key={t.id}>
                  <td>
                    <span className="flex items-center gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-xs font-bold text-brand">{t.name.slice(0, 2).toUpperCase()}</span>
                      <span className="min-w-0"><b className="block truncate">{t.name}</b><span className="block truncate text-xs text-slate-500">{t.email || t.phone || t.slug}</span></span>
                      <a href={`/portal/${t.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-1 text-slate-500 hover:text-brand" aria-label="Open portal"><ArrowUpRight className="h-4 w-4" /></a>
                    </span>
                  </td>
                  <td>{sub ? <span className="flex flex-col gap-1"><b className="capitalize">{sub.plan_code}</b><StatusBadge s={sub.status} /></span> : <span className="text-slate-500">—</span>}</td>
                  <td><StatusBadge s={t.status} /></td>
                  <td>{members.get(t.id) ?? 0}</td>
                  <td className="whitespace-nowrap text-slate-500">{fmtDate(t.created_at)}</td>
                  <td className="whitespace-nowrap text-slate-500">{fmtDate(sub?.current_period_end ?? t.trial_ends_at)}</td>
                  <td><AgencyActions id={t.id} status={t.status} plan={sub?.plan_code ?? null} subId={sub?.id ?? null} trialEnd={t.trial_ends_at} plans={plans} /></td>
                </tr>
              );
            })}
            {!tenants.length && <tr><td colSpan={7} className="py-10 text-center text-slate-500">No agencies match.</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
