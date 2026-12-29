import { Bot, Headset, Megaphone, Phone, PhoneCall, Timer } from "lucide-react";
import Link from "next/link";
import { DispatchButton } from "@/components/portal/DispatchButton";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { UpgradeCard } from "@/components/portal/UpgradeCard";
import type { PayInfo } from "@/components/portal/Checkout";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";

/** AI voice agent + call center hub inside the agency portal. */
export default async function CallCenter({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="call-center">{c}</PortalShell>;
  if (ctx.locked.has("call-center")) {
    const { data: pay } = await ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle();
    return shell(<UpgradeCard base={ctx.base} bn={bn} title={bn ? "এআই ভয়েস কল সেন্টার" : "AI voice call center"} unlock={ctx.unlock["call-center"]} tenantId={ctx.tenant.id} pay={(pay?.value ?? {}) as PayInfo} canBuy={["tenant_owner", "tenant_admin"].includes(ctx.role)} />);
  }
  const [{ data: stats }, { data: tel }, { data: recent }] = await Promise.all([
    ctx.sb.rpc("call_stats", { p_tenant: ctx.tenant.id }),
    ctx.sb.from("telephony_settings").select("provider,from_number,status").eq("tenant_id", ctx.tenant.id).maybeSingle(),
    ctx.sb.from("calls").select("id,phone,status,duration_sec,outcome,created_at,crm_leads(full_name),clients(full_name),call_agents(name)").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }).limit(8),
  ]);
  const s = (stats ?? {}) as Record<string, number>;
  const connected = tel?.status === "connected";
  const tiles: [typeof Phone, string, number][] = [[PhoneCall, bn ? "আজকের কল" : "Calls today", s.today ?? 0], [Timer, bn ? "সারিতে" : "Queued", s.queued ?? 0], [Phone, bn ? "সম্পন্ন" : "Completed", s.completed ?? 0], [Bot, bn ? "এ মাসের মিনিট" : "Minutes this month", s.minutes ?? 0]];
  const links: [string, typeof Bot, string, string][] = [["call-agents", Headset, bn ? "কল এজেন্ট" : "Call agents", bn ? "এআই এজেন্টের ভাষা, ভয়েস, স্ক্রিপ্ট; মানুষ এজেন্ট" : "AI agent language, voice, script; human agents"],
    ["campaigns", Megaphone, bn ? "ক্যাম্পেইন" : "Campaigns", bn ? "নতুন লিড বা বকেয়া ক্লায়েন্টদের একসাথে কল" : "Call new leads or clients with dues in bulk"],
    ["calls", Phone, bn ? "কল লগ" : "Call log", bn ? "প্রতিটি কলের ফলাফল, সারাংশ, ট্রান্সক্রিপ্ট" : "Outcome, summary and transcript of every call"]];
  return shell(
    <div className="mx-auto max-w-6xl space-y-6">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "এআই কল সেন্টার" : "AI call center"}</h1>
        <p className="mt-1 text-sm text-slate-500">{bn ? "এআই ভয়েস এজেন্ট বাংলায় লিড ফলো-আপ, পেমেন্ট রিমাইন্ডার আর আপডেট কল করে" : "AI voice agents call leads, chase payments and share updates — in Bangla"}</p></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([I, l, v]) => <div key={l} className="card p-5"><div className="flex items-center justify-between"><p className="text-sm text-slate-500">{l}</p><I className="h-5 w-5 text-brand" /></div><p className="mt-3 text-3xl font-extrabold">{v}</p></div>)}
      </div>
      <section className={`card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between ${connected ? "" : "neon-ring"}`}>
        <div><p className="flex items-center gap-2 font-bold"><span className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-emerald-400 shadow-[0_0_10px_#34d399]" : "glow-dot bg-brand"}`} />{connected ? `${bn ? "ভয়েস লাইন যুক্ত" : "Voice line connected"} · ${tel?.from_number ?? ""}` : (bn ? "ভয়েস লাইন এখনো যুক্ত হয়নি" : "Voice line not connected yet")}</p>
          <p className="mt-1 text-sm text-slate-500">{connected ? (bn ? "সারির কলগুলো এখন ডায়াল করা যাবে।" : "Queued calls can be dialed now.") : (bn ? "এজেন্ট, ক্যাম্পেইন ও কল সারি এখনই তৈরি করুন — Click Marketing Tools টিম নম্বর যুক্ত করলেই কল শুরু হবে।" : "Set up agents, campaigns and the call queue now — calls start as soon as our team connects your number.")}</p></div>
        <DispatchButton tenantId={ctx.tenant.id} bn={bn} />
      </section>
      <div className="grid gap-4 md:grid-cols-3">
        {links.map(([k, I, t, d]) => (
          <Link key={k} href={`${ctx.base}/${k}`} className="card card-hover p-6"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand shadow-[0_0_20px_-6px_var(--brand)]"><I className="h-5 w-5" /></span>
            <h2 className="mt-4 font-bold">{t}</h2><p className="mt-1 text-sm text-slate-500">{d}</p></Link>))}
      </div>
      <section className="card p-5">
        <div className="flex items-center justify-between"><h2 className="font-bold">{bn ? "সাম্প্রতিক কল" : "Recent calls"}</h2><Link href={`${ctx.base}/calls`} className="text-sm font-semibold text-brand">{bn ? "সব দেখুন" : "View all"}</Link></div>
        {recent?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{recent.map((c) => {
          const who = (c.crm_leads as unknown as { full_name: string } | null)?.full_name ?? (c.clients as unknown as { full_name: string } | null)?.full_name ?? c.phone;
          return <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><span className="block truncate font-semibold">{who}</span><span className="text-xs text-slate-500">{c.phone} · {(c.call_agents as unknown as { name: string } | null)?.name ?? "—"}</span></span>
            <span className="shrink-0 rounded-full bg-[var(--tint)] px-2.5 py-1 text-xs font-semibold capitalize">{c.status.replace("_", " ")}</span></li>; })}</ul>
          : <p className="mt-3 text-sm text-slate-500">{bn ? "এখনো কোনো কল নেই — একটি এজেন্ট আর ক্যাম্পেইন বানিয়ে শুরু করুন।" : "No calls yet — create an agent and a campaign to start."}</p>}
      </section>
    </div>
  );
}
