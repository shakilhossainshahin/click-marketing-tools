import { headers } from "next/headers";
import { PayInfoForm } from "@/components/admin/AdminEditors";
import { AdminPasswordForm } from "@/components/admin/AdminPasswordForm";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { fmtDate, getAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · Super admin" };
type Conn = Record<string, { label: string; connected: boolean; needs: string[] }>;

/** Platform settings: which outside services are connected, and the payment details agencies see at checkout. */
export default async function Settings() {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const local = /localhost|127[.]0[.]0[.]1/.test(host);
  const [conn, { data: pay }, { count: admins }] = await Promise.all([
    fetch(`${local ? "http://127.0.0.1:8000" : `https://${host}`}/api/py/integrations/status`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({})) as Promise<Conn>,
    a.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle(),
    a.sb.from("platform_admins").select("user_id", { count: "exact", head: true }),
  ]);
  const entries = Object.entries(conn ?? {});
  const on = entries.filter(([, c]) => c.connected).length;
  return (
    <AdminShell active="settings" email={a.email} title="Settings" sub={`${admins ?? 0} platform admin${admins === 1 ? "" : "s"} · ${on} of ${entries.length} connections live · last checked ${fmtDate(new Date().toISOString())}`}>
      <section className="card p-5">
        <h2 className="font-bold">Connections</h2>
        <p className="mt-1 text-sm text-slate-500">Each switches on once its keys are pasted in Setup &amp; environment (or set in Vercel).</p>
        <ul className="stagger mt-4 grid gap-3 sm:grid-cols-2">
          {entries.map(([k, c]) => (
            <li key={k} className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--tint)] p-4 text-sm">
              <span className="min-w-0"><b>{c.label}</b>{!c.connected && <span className="mt-0.5 block truncate font-mono text-xs text-slate-500">{c.needs.join(", ")}</span>}</span>
              <span className={`badge ${c.connected ? "badge-ok" : "badge-lock"}`}>{c.connected ? "Connected" : "Not connected"}</span>
            </li>
          ))}
          {!entries.length && <li className="text-sm text-slate-500">Couldn&apos;t reach the API to check connections.</li>}
        </ul>
      </section>
      <section className="card mt-6 p-5">
        <h2 className="font-bold">Payment details for agencies</h2>
        <p className="mb-4 mt-1 text-sm text-slate-500">Shown in the checkout when an agency pays manually (bKash, Nagad or bank).</p>
        <PayInfoForm initial={((pay as { value?: unknown } | null)?.value ?? {}) as { bkash?: string; nagad?: string; bank?: string; note_bn?: string; note_en?: string }} />
      </section>
      <div className="mt-6"><AdminPasswordForm email={a.email} /></div>
    </AdminShell>
  );
}
