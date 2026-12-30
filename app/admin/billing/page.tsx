import { AdminActions } from "@/components/admin/AdminActions";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { fmtDate, getAdmin } from "@/lib/admin";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Billing · Super admin" };
type P = { id: string; amount: number; provider: string; provider_txn_id: string; status: string; created_at: string; tenants: unknown; orders: unknown };
type V = { id: string; service_code: string; notes: string | null; created_at: string; tenants: unknown };

/** Money in: manual payments to verify, expert-service requests to approve, and the payment history. */
export default async function Billing() {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const [{ data: pd }, { data: vd }] = await Promise.all([
    a.sb.from("payments").select("id,amount,provider,provider_txn_id,status,created_at,tenants(name,slug),orders(items)").order("created_at", { ascending: false }).limit(80),
    a.sb.from("service_activations").select("id,service_code,notes,created_at,tenants(name,slug)").eq("status", "pending_review").order("created_at"),
  ]);
  const pays = (pd ?? []) as P[];
  const reqs = (vd ?? []) as V[];
  const pending = pays.filter((p) => p.status === "pending");
  const verified = pays.filter((p) => p.status === "verified").reduce((n, p) => n + p.amount, 0);
  const tn = (x: unknown) => (x as { name?: string; slug?: string } | null) ?? {};
  const items = (x: unknown) => ((x as { items?: { name: string; cycle: string }[] } | null)?.items ?? []).map((i) => `${i.name} (${i.cycle})`).join(", ");
  return (
    <AdminShell active="billing" email={a.email} title="Billing & payments" sub="Verify manual payments and approve expert services. Approving unlocks the agency's plan or add-on instantly."
      badges={{ billing: pending.length + reqs.length }}>
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["Waiting to verify", pending.length], ["Service requests", reqs.length], ["Verified (last 80)", formatMoney(verified, "BDT", "en")], ["Payments shown", pays.length]] as [string, string | number][]).map(([l, v]) => (
          <div key={l} className="kpi"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{l}</p><p className="text-gradient mt-2 text-2xl font-extrabold">{v}</p></div>
        ))}
      </div>
      <section className="card mt-6 p-5">
        <h2 className="font-bold">Payments to verify · {pending.length}</h2>
        {pending.length ? (
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0"><b>{tn(p.tenants).name}</b> <span className="text-slate-500">· {tn(p.tenants).slug} · {fmtDate(p.created_at)}</span>
                  <span className="block text-slate-600">{items(p.orders) || "—"} — <b className="text-ink">{formatMoney(p.amount, "BDT", "en")}</b></span>
                  <span className="block font-mono text-xs text-brand">{p.provider} · {p.provider_txn_id}</span></span>
                <AdminActions kind="payment" id={p.id} />
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-slate-500">Nothing waiting. 🎉</p>}
      </section>
      <section className="card mt-6 p-5">
        <h2 className="font-bold">Expert service requests · {reqs.length}</h2>
        {reqs.length ? (
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {reqs.map((x) => (
              <li key={x.id} className="flex flex-col gap-3 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span><b>{tn(x.tenants).name}</b> — <span className="badge badge-muted">{x.service_code}</span>{x.notes && <span className="mt-1 block text-slate-500">{x.notes}</span>}</span>
                <AdminActions kind="service" id={x.id} />
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-slate-500">Nothing waiting.</p>}
      </section>
      <section className="card mt-6 overflow-x-auto p-2">
        <h2 className="px-3 pt-3 font-bold">Payment history</h2>
        <table className="table-pro mt-2 min-w-[720px]">
          <thead><tr><th>Agency</th><th>Items</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            {pays.map((p) => (
              <tr key={p.id}><td><b>{tn(p.tenants).name}</b></td><td className="max-w-[260px] truncate text-slate-500">{items(p.orders) || "—"}</td>
                <td className="font-semibold">{formatMoney(p.amount, "BDT", "en")}</td><td className="capitalize text-slate-500">{p.provider}</td>
                <td><StatusBadge s={p.status} /></td><td className="whitespace-nowrap text-slate-500">{fmtDate(p.created_at)}</td></tr>
            ))}
            {!pays.length && <tr><td colSpan={6} className="py-10 text-center text-slate-500">No payments yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </AdminShell>
  );
}
