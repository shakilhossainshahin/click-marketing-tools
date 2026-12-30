import { TicketControls } from "@/components/admin/AdminEditors";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { fmtDate, getAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support · Super admin" };
type Tk = { id: string; tenant_id: string; subject: string; body: string; status: string; priority: string; created_at: string; tenants: unknown };

/** Support tickets from every agency: change status and reply into the agency's ticket thread. */
export default async function Support({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const all = (await searchParams).all === "1";
  let q = a.sb.from("support_tickets").select("id,tenant_id,subject,body,status,priority,created_at,tenants(name,slug)").order("created_at", { ascending: false }).limit(60);
  if (!all) q = q.in("status", ["open", "pending"]);
  const { data } = await q;
  const tickets = (data ?? []) as Tk[];
  return (
    <AdminShell active="support" email={a.email} title="Support tickets" sub={all ? "All tickets" : "Open and pending tickets"} badges={{ support: all ? 0 : tickets.length }}
      actions={<a href={all ? "/admin/support" : "/admin/support?all=1"} className="btn-ghost">{all ? "Show open only" : "Show all"}</a>}>
      <div className="stagger space-y-3">
        {tickets.map((t) => {
          const tn = (t.tenants as { name?: string } | null) ?? {};
          return (
            <article key={t.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><h2 className="font-bold">{t.subject}</h2><p className="text-xs text-slate-500">{tn.name} · {fmtDate(t.created_at)}</p></div>
                <span className="flex gap-1.5">{(t.priority === "urgent" || t.priority === "high") && <span className="badge badge-bad capitalize">{t.priority}</span>}<StatusBadge s={t.status} /></span>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{t.body}</p>
              <TicketControls id={t.id} tenantId={t.tenant_id} status={t.status} />
            </article>
          );
        })}
        {!tickets.length && <div className="card p-10 text-center text-sm text-slate-500">No tickets here. 🎉</div>}
      </div>
    </AdminShell>
  );
}
