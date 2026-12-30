import { ArrowRight, Bot, CheckCircle2, CircleDashed, Clock, Globe, Headset, Megaphone, Phone, PhoneCall, PhoneIncoming, Sparkles, Timer, UserPlus } from "lucide-react";
import Link from "next/link";
import { DispatchButton } from "@/components/portal/DispatchButton";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { UpgradeCard } from "@/components/portal/UpgradeCard";
import type { PayInfo } from "@/components/portal/Checkout";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";

/** Voice AI hub inside the agency portal: live numbers, setup progress, shortcuts and the latest calls. */
export default async function CallCenter({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const L = (b: string, e: string) => (bn ? b : e);
  const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="call-center">{c}</PortalShell>;
  if (ctx.locked.has("call-center")) {
    const { data: pay } = await ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle();
    return shell(<UpgradeCard base={ctx.base} bn={bn} title={L("এআই ভয়েস কল সেন্টার", "AI voice call center")} unlock={ctx.unlock["call-center"]} tenantId={ctx.tenant.id} pay={(pay?.value ?? {}) as PayInfo} canBuy={["tenant_owner", "tenant_admin"].includes(ctx.role)} />);
  }
  const [vs, cs, { data: tel }, { data: recent }, { data: agents }] = await Promise.all([
    ctx.sb.rpc("voice_stats", { p_tenant: ctx.tenant.id }),
    ctx.sb.rpc("call_stats", { p_tenant: ctx.tenant.id }),
    ctx.sb.from("telephony_settings").select("*").eq("tenant_id", ctx.tenant.id).maybeSingle(),
    ctx.sb.from("calls").select("id,phone,status,direction,duration_sec,outcome,created_at,crm_leads(full_name),clients(full_name),call_agents(name)").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }).limit(8),
    ctx.sb.from("call_agents").select("id,knowledge").eq("tenant_id", ctx.tenant.id).eq("kind", "ai"),
  ]);
  const s = ((vs.error ? cs.data : vs.data) ?? {}) as Record<string, number>;
  const t = (tel ?? null) as Record<string, unknown> | null;
  const connected = t?.status === "connected";
  const ag = (agents ?? []) as { id: string; knowledge?: string }[];
  const tiles: [typeof Phone, string, string | number, string][] = [
    [PhoneCall, L("আজকের কল", "Calls today"), s.today ?? 0, L(`এ মাসে ${s.month ?? 0}`, `${s.month ?? 0} this month`)],
    [UserPlus, L("এআই লিড (মাস)", "AI leads (month)"), s.leads ?? 0, L("কল থেকে CRM-এ", "From calls into CRM")],
    [Clock, L("মিনিট (মাস)", "Minutes (month)"), s.minutes ?? 0, L(`গড় ${s.avg_sec ?? 0} সেকেন্ড`, `avg ${s.avg_sec ?? 0}s per call`)],
    [Timer, L("সারিতে", "Queued"), s.queued ?? 0, L(`উত্তর হার ${s.answer_rate ?? 0}%`, `${s.answer_rate ?? 0}% answer rate`)],
  ];
  const steps: [string, boolean, string][] = [
    [L("একটি এআই এজেন্ট বানান", "Create an AI agent"), ag.length > 0, "call-agents"],
    [L("এজেন্টকে এজেন্সির তথ্য শেখান", "Teach it your agency (knowledge)"), ag.some((a) => (a.knowledge ?? "").length > 40), "call-agents"],
    [L("ফোন লাইন যুক্ত (প্ল্যাটফর্ম টিম)", "Phone line connected (platform team)"), connected, "call-center"],
    [L("ইনকামিং কলের জন্য এজেন্ট ঠিক করুন", "Pick who answers incoming calls"), !!t?.inbound_agent_id, "call-agents"],
    [L("ওয়েবসাইটে ভয়েস বাটন চালু", "Voice button on your website"), !!t?.widget_enabled, "call-agents"],
  ];
  const done = steps.filter((x) => x[1]).length;
  const links: [string, typeof Bot, string, string][] = [
    ["call-agents", Sparkles, L("ভয়েস এজেন্ট স্টুডিও", "Voice agent studio"), L("টেমপ্লেট, বাংলা কণ্ঠ, জ্ঞান, টেস্ট কল", "Templates, Bangla voices, knowledge, test calls")],
    ["campaigns", Megaphone, L("ক্যাম্পেইন", "Campaigns"), L("নতুন লিড বা বকেয়া ক্লায়েন্টদের একসাথে কল", "Call new leads or clients with dues in bulk")],
    ["calls", Phone, L("কল লগ", "Call log"), L("সারাংশ, ট্রান্সক্রিপ্ট, রেকর্ডিং", "Summaries, transcripts, recordings")],
  ];
  return shell(
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 animate-fade-up">
        <div><p className="eyebrow"><Headset className="h-3.5 w-3.5" />Voice AI</p><h1 className="h-title mt-2">{L("এআই কল সেন্টার", "AI call center")}</h1>
          <p className="mt-1 text-sm text-slate-500">{L("এআই এজেন্ট বাংলায় কল ধরে, লিড ফলো-আপ করে, পেমেন্ট মনে করায় — আর প্রতিটি কল CRM-এ লিখে রাখে।", "AI agents answer in Bangla, follow up leads, chase payments — and log every call into your CRM.")}</p></div>
        <Link href={`${ctx.base}/call-agents`} className="btn btn-primary"><Sparkles className="h-4 w-4" />{L("এজেন্ট স্টুডিও", "Open studio")}</Link>
      </div>
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([I, l, v, h]) => <div key={l} className="kpi"><div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{l}</p><I className="h-4 w-4 text-brand" /></div><p className="text-gradient mt-2 text-3xl font-extrabold">{v}</p><p className="mt-1 text-xs text-slate-500">{h}</p></div>)}
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-3">
          <div className="flex items-center justify-between"><h2 className="font-bold">{L("সেটআপ", "Setup")}</h2><span className="text-sm text-slate-500">{done}/{steps.length}</span></div>
          <div className="meter mt-3"><span style={{ width: `${Math.round((done / steps.length) * 100)}%` }} /></div>
          <ol className="mt-4 space-y-2">
            {steps.map(([label, ok, href]) => (
              <li key={label}><Link href={`${ctx.base}/${href}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition hover:bg-[var(--tint)]">
                {ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" /> : <CircleDashed className="h-5 w-5 shrink-0 text-slate-400" />}
                <span className={`flex-1 ${ok ? "text-slate-500" : "font-medium"}`}>{label}</span>{!ok && <ArrowRight className="h-4 w-4 text-slate-400" />}</Link></li>
            ))}
          </ol>
        </section>
        <section className={`card flex flex-col justify-between gap-4 p-5 lg:col-span-2 ${connected ? "" : "neon-ring"}`}>
          <div>
            <p className="flex items-center gap-2 font-bold"><span className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-emerald-400 shadow-[0_0_10px_#34d399]" : "glow-dot bg-brand"}`} />{connected ? L("ভয়েস লাইন চালু", "Voice line live") : L("ভয়েস লাইন যুক্ত হয়নি", "Voice line not connected")}</p>
            {connected && <p className="mt-2 flex items-center gap-2 text-2xl font-extrabold"><PhoneIncoming className="h-5 w-5 text-brand" />{String(t?.from_number ?? "")}</p>}
            <p className="mt-2 text-sm text-slate-500">{connected ? L("ইনকামিং কল এআই এজেন্ট ধরবে; সারির কল এখনই ডায়াল করা যায়।", "Incoming calls are answered by your AI agent; queued calls can be dialed now.") : L("এজেন্ট, ক্যাম্পেইন ও ওয়েবসাইট বাটন এখনই সেটআপ করুন — নম্বর যুক্ত হলেই কল শুরু হবে।", "Set up agents, campaigns and the website button now — calls start as soon as your number is connected.")}</p>
            {!!t?.widget_enabled && <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-600"><Globe className="h-3.5 w-3.5" />{L("ওয়েবসাইটে ভয়েস বাটন চালু", "Website voice button is on")}</p>}
          </div>
          <DispatchButton tenantId={ctx.tenant.id} bn={bn} />
        </section>
      </div>
      <div className="stagger grid gap-4 md:grid-cols-3">
        {links.map(([k, I, ti, d]) => (
          <Link key={k} href={`${ctx.base}/${k}`} className="tile"><span className="tile-icon"><I className="h-5 w-5" /></span><h2 className="mt-4 font-bold">{ti}</h2><p className="mt-1 text-sm text-slate-500">{d}</p></Link>))}
      </div>
      <section className="card p-5">
        <div className="flex items-center justify-between"><h2 className="font-bold">{L("সাম্প্রতিক কল", "Recent calls")}</h2><Link href={`${ctx.base}/calls`} className="text-sm font-semibold text-brand">{L("সব দেখুন", "View all")}</Link></div>
        {recent?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{recent.map((c) => {
          const who = (c.crm_leads as unknown as { full_name: string } | null)?.full_name ?? (c.clients as unknown as { full_name: string } | null)?.full_name ?? c.phone;
          return <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="flex min-w-0 items-center gap-3">{c.direction === "inbound" ? <PhoneIncoming className="h-4 w-4 shrink-0 text-emerald-500" /> : <PhoneCall className="h-4 w-4 shrink-0 text-brand" />}<span className="min-w-0"><span className="block truncate font-semibold">{who}</span><span className="text-xs text-slate-500">{c.phone} · {(c.call_agents as unknown as { name: string } | null)?.name ?? "—"}</span></span></span>
            <span className="flex shrink-0 items-center gap-2">{c.outcome === "lead_captured" && <span className="badge badge-ok">{L("লিড", "Lead")}</span>}<span className="badge badge-muted capitalize">{String(c.status).replace("_", " ")}</span></span></li>; })}</ul>
          : <p className="mt-3 text-sm text-slate-500">{L("এখনো কোনো কল নেই — একটি এজেন্ট বানিয়ে টেস্ট কল দিন।", "No calls yet — create an agent and make a test call.")}</p>}
      </section>
    </div>
  );
}
