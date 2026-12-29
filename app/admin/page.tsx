import { ShieldCheck } from "lucide-react";
import { AdminActions } from "@/components/admin/AdminActions";
import type { VisaConfig } from "@/components/visa/VisaCheck";
import { VisaChecklistEditor } from "@/components/visa/VisaChecklistEditor";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { getAuthText } from "@/lib/authText";
import { formatMoney } from "@/lib/money";
import { headers } from "next/headers";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Platform admin" };

/** Platform admin (Click Marketing Tools team): verify payments, review expert services, see leads. */
export default async function Admin() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const t = getAuthText("en");
  if (!user) return <AuthShell title="Platform admin" sub="Sign in with your admin account." perks={["Verify payments", "Approve expert services", "See every agency"]}><LoginForm t={t} redirectTo="/admin" /></AuthShell>;
  const { data: isAdmin } = await sb.rpc("is_platform_admin");
  if (!isAdmin) return (
    <main className="flex min-h-dvh items-center justify-center p-6"><div className="card max-w-md p-10 text-center"><Logo /><h1 className="mt-6 text-xl font-bold">No admin access</h1>
      <p className="mt-2 text-slate-500">{user.email} isn&apos;t a platform admin.</p><div className="mt-6"><SignOutButton label="Sign out" to="/admin" /></div></div></main>);
  const [{ data: stats }, { data: pays }, { data: svcs }, { data: leads }, { data: tenants }, { data: visaCfg }, { data: checks }] = await Promise.all([
    sb.rpc("platform_stats"),
    sb.from("payments").select("id,amount,provider_txn_id,created_at,tenants(name,slug),orders(items)").eq("status", "pending").order("created_at"),
    sb.from("service_activations").select("id,service_code,notes,created_at,tenants(name,slug)").eq("status", "pending_review").order("created_at"),
    sb.from("leads").select("id,name,agency,phone,email,message,created_at").order("created_at", { ascending: false }).limit(10),
    sb.from("tenants").select("id,name,slug,status,created_at").order("created_at", { ascending: false }).limit(20),
    sb.rpc("visa_check_config"),
    sb.from("visa_assessments").select("id,full_name,destination_country,visa_type,score,source,created_at,tenants(name)").order("created_at", { ascending: false }).limit(12),
  ]);
  const s = (stats ?? {}) as Record<string, number>;
  const h = await headers(); const host = h.get("x-forwarded-host") ?? h.get("host") ?? ""; const local = /localhost|127\.0\.0\.1/.test(host);
  const conn = await fetch(`${local ? "http://127.0.0.1:8000" : `https://${host}`}/api/py/integrations/status`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({})) as Record<string, { label: string; connected: boolean; needs: string[] }>;
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between"><span className="flex items-center gap-3"><Logo /><span className="eyebrow"><ShieldCheck className="h-3.5 w-3.5" />Admin</span></span><span className="flex gap-1"><ThemeToggle /><SignOutButton compact label="Sign out" to="/admin" /></span></header>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Agencies", s.tenants], ["On trial", s.trialing], ["Paying", s.active], ["Revenue this month", formatMoney(s.revenue_month ?? 0, "BDT", "en")]].map(([l, v]) => (
          <div key={String(l)} className="card p-5"><p className="text-sm text-slate-500">{l}</p><p className="text-gradient mt-2 text-3xl font-extrabold">{v ?? 0}</p></div>))}
      </div>
      <section className="card p-5">
        <h2 className="font-bold">Connections</h2>
        <p className="mt-1 text-sm text-slate-500">Each switches on as soon as its keys are added in Vercel → Settings → Environment Variables (see docs/ENVIRONMENT.md).</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">{Object.entries(conn).map(([k, c]) => (
          <li key={k} className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--line)] p-3 text-sm"><span><b>{c.label}</b>{!c.connected && <span className="block font-mono text-xs text-slate-500">{c.needs.join(", ")}</span>}</span>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${c.connected ? "bg-emerald-400/15 text-emerald-300" : "bg-brand-soft text-brand"}`}>{c.connected ? "Connected" : "Not connected"}</span></li>))}</ul>
      </section>
      <section className="card p-5">
        <h2 className="font-bold">Visa check &amp; document assessment</h2>
        <p className="mt-1 text-sm text-slate-500">One checklist for every agency&apos;s client portal, website and embeds. Agencies review the submissions in their own portal.</p>
        {checks?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{checks.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span><b>{c.full_name}</b> <span className="text-slate-500">· {(c.tenants as unknown as { name: string } | null)?.name} · {c.destination_country} / {c.visa_type} · {c.source}</span></span>
            <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand">{c.score}/100</span></li>))}</ul>
          : <p className="mt-3 text-sm text-slate-500">No visa checks yet.</p>}
        <div className="mt-5 border-t border-[var(--line)] pt-5"><VisaChecklistEditor initial={(visaCfg ?? null) as VisaConfig | null} /></div>
      </section>
      <section className="card p-5">
        <h2 className="font-bold">Payments to verify · {pays?.length ?? 0}</h2>
        {pays?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{pays.map((p) => {
          const tn = p.tenants as unknown as { name: string; slug: string }; const items = ((p.orders as unknown as { items: { name: string; cycle: string }[] })?.items ?? []).map((i) => `${i.name} (${i.cycle})`).join(", ");
          return <li key={p.id} className="flex flex-col gap-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span><b>{tn?.name}</b> <span className="text-slate-500">· {tn?.slug}</span><span className="block text-slate-600">{items} — <b>{formatMoney(p.amount, "BDT", "en")}</b></span><span className="block font-mono text-xs text-brand">{p.provider_txn_id}</span></span>
            <AdminActions kind="payment" id={p.id} /></li>; })}</ul> : <p className="mt-3 text-sm text-slate-500">Nothing waiting.</p>}
      </section>
      <section className="card p-5">
        <h2 className="font-bold">Expert service requests · {svcs?.length ?? 0}</h2>
        {svcs?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{svcs.map((x) => { const tn = x.tenants as unknown as { name: string };
          return <li key={x.id} className="flex flex-col gap-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"><span><b>{tn?.name}</b> — {x.service_code}{x.notes ? <span className="block text-slate-500">{x.notes}</span> : null}</span><AdminActions kind="service" id={x.id} /></li>; })}</ul>
          : <p className="mt-3 text-sm text-slate-500">Nothing waiting.</p>}
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5"><h2 className="font-bold">Newest agencies</h2><ul className="mt-3 divide-y divide-[var(--line-soft)]">{(tenants ?? []).map((x) => (
          <li key={x.id} className="flex justify-between py-2.5 text-sm"><span><b>{x.name}</b> <span className="text-slate-500">· {x.slug}</span></span><span className="text-xs capitalize text-slate-500">{x.status}</span></li>))}</ul></section>
        <section className="card p-5"><h2 className="font-bold">Website enquiries</h2><ul className="mt-3 divide-y divide-[var(--line-soft)]">{(leads ?? []).map((l) => (
          <li key={l.id} className="py-2.5 text-sm"><b>{l.name}</b> {l.agency && <span className="text-slate-500">· {l.agency}</span>}<span className="block text-slate-500">{[l.phone, l.email].filter(Boolean).join(" · ")}</span>{l.message && <span className="block truncate text-slate-600">{l.message}</span>}</li>))}
          {!leads?.length && <li className="py-2.5 text-sm text-slate-500">None yet.</li>}</ul></section>
      </div>
    </main>
  );
}
