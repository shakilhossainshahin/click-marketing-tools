import { ArrowUpRight, CreditCard, Headset, Inbox, Store } from "lucide-react";
import Link from "next/link";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { fmtDate, getAdmin } from "@/lib/admin";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Super admin" };
type T = { id: string; name: string; slug: string; status: string; created_at: string };
type S = { plan_code: string; status: string };

/** Super admin overview: platform KPIs, what needs attention, sign-up trend, plan mix, newest agencies. */
export default async function AdminHome() {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const [{ data: stats }, { data: tn }, { count: openTickets }, { data: sb }, { data: leads }] = await Promise.all([
    a.usb.rpc("platform_stats"),
    a.sb.from("tenants").select("id,name,slug,status,created_at").order("created_at", { ascending: false }).limit(500),
    a.sb.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "pending"]),
    a.sb.from("subscriptions").select("plan_code,status"),
    a.sb.from("leads").select("id,name,agency,created_at").order("created_at", { ascending: false }).limit(5),
  ]);
  const s = (stats ?? {}) as Record<string, number>;
  const tenants = (tn ?? []) as T[];
  const subs = (sb ?? []) as S[];
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (29 - i));
    return { d, n: 0 };
  });
  for (const t of tenants) {
    const c = new Date(t.created_at); c.setHours(0, 0, 0, 0);
    const hit = days.find((x) => x.d.getTime() === c.getTime());
    if (hit) hit.n += 1;
  }
  const peak = Math.max(1, ...days.map((x) => x.n));
  const last30 = days.reduce((n, x) => n + x.n, 0);
  const mix = new Map<string, number>();
  for (const x of subs) if (["trialing", "active", "grace"].includes(x.status)) mix.set(x.plan_code, (mix.get(x.plan_code) ?? 0) + 1);
  const mixTotal = Math.max(1, [...mix.values()].reduce((n, v) => n + v, 0));
  const kpis: [string, string | number, string][] = [
    ["Agencies", s.tenants ?? 0, `+${last30} in 30 days`],
    ["On trial", s.trialing ?? 0, "Trialing subscriptions"],
    ["Paying", s.active ?? 0, "Active subscriptions"],
    ["Revenue this month", formatMoney(s.revenue_month ?? 0, "BDT", "en"), "Verified payments"],
  ];
  const todo: [string, number, string, typeof CreditCard][] = [
    ["Payments to verify", s.pending_payments ?? 0, "/admin/billing", CreditCard],
    ["Expert service requests", s.pending_services ?? 0, "/admin/billing", Store],
    ["Open support tickets", openTickets ?? 0, "/admin/support", Headset],
    ["Website enquiries", s.leads ?? 0, "/admin/enquiries", Inbox],
  ];
  return (
    <AdminShell active="overview" email={a.email} title="Platform overview" sub="Everything happening across Click Marketing Tools."
      badges={{ billing: (s.pending_payments ?? 0) + (s.pending_services ?? 0), support: openTickets ?? 0 }}>
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(([l, v, h]) => (
          <div key={l} className="kpi">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{l}</p>
            <p className="text-gradient mt-2 text-3xl font-extrabold">{v}</p>
            <p className="mt-1 text-xs text-slate-500">{h}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-bold">Agency sign-ups</h2><span className="badge badge-muted">Last 30 days · {last30}</span></div>
          <div className="mt-5 flex h-40 items-end gap-1">
            {days.map((x, i) => (
              <div key={i} title={`${x.d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}: ${x.n}`} className="spark-bar"
                style={{ height: `${Math.max(4, (x.n / peak) * 100)}%`, animationDelay: `${i * 0.015}s`, opacity: x.n ? undefined : 0.25 }} />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-slate-500"><span>30 days ago</span><span>Today</span></div>
        </section>
        <section className="card p-5">
          <h2 className="font-bold">Needs your attention</h2>
          <ul className="mt-4 space-y-2">
            {todo.map(([l, n, href, I]) => (
              <li key={l}>
                <Link href={href} className="side-link !text-ink">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand"><I className="h-4 w-4" /></span>
                  <span className="flex-1">{l}</span>
                  <span className={`badge ${n ? "badge-lock" : "badge-muted"}`}>{n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="font-bold">Plan mix</h2>
          <p className="mt-1 text-xs text-slate-500">Trialing + active subscriptions</p>
          <ul className="mt-4 space-y-3">
            {[...mix.entries()].sort((x, y) => y[1] - x[1]).map(([p, n]) => (
              <li key={p}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-semibold capitalize">{p}</span><span className="text-slate-500">{n}</span></div>
                <div className="meter"><span style={{ width: `${Math.round((n / mixTotal) * 100)}%` }} /></div>
              </li>
            ))}
            {!mix.size && <li className="text-sm text-slate-500">No subscriptions yet.</li>}
          </ul>
        </section>
        <section className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-bold">Newest agencies</h2><Link href="/admin/agencies" className="text-sm font-semibold text-brand">All agencies →</Link></div>
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {tenants.slice(0, 6).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0"><b className="block truncate">{t.name}</b><span className="text-xs text-slate-500">{t.slug} · joined {fmtDate(t.created_at)}</span></span>
                <span className="flex shrink-0 items-center gap-2"><StatusBadge s={t.status} />
                  <a href={`/portal/${t.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-slate-500 hover:bg-[var(--tint-2)] hover:text-brand" aria-label="Open portal"><ArrowUpRight className="h-4 w-4" /></a></span>
              </li>
            ))}
            {!tenants.length && <li className="py-3 text-sm text-slate-500">No agencies yet.</li>}
          </ul>
          {!!(leads ?? []).length && (
            <p className="mt-4 border-t border-[var(--line)] pt-4 text-xs text-slate-500">Latest enquiry: <b className="text-ink">{(leads as { name: string; agency: string | null }[])[0].name}</b>
              {(leads as { agency: string | null }[])[0].agency ? ` · ${(leads as { agency: string | null }[])[0].agency}` : ""} · <Link href="/admin/enquiries" className="text-brand">see all</Link></p>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
