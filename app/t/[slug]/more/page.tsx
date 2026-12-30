import {
  ArrowUpRight, Bell, Briefcase, Calculator, CheckSquare, CreditCard, FileText, Folder, Globe, History, Inbox, LayoutDashboard, Lock,
  Network, Percent, PhoneCall, Plane, Plug, Receipt, Settings, Sparkles, Store, Users, Wallet, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { STAFF_NAV } from "@/lib/modules";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
type L2 = [string, string];

const ICONS: Record<string, LucideIcon> = {
  layout: LayoutDashboard, inbox: Inbox, users: Users, "file-text": FileText, folder: Folder, wallet: Wallet, plane: Plane, network: Network,
  percent: Percent, "check-square": CheckSquare, receipt: Receipt, calculator: Calculator, briefcase: Briefcase, settings: Settings, store: Store,
  "credit-card": CreditCard, bell: Bell, globe: Globe, plug: Plug, "phone-call": PhoneCall, history: History, sparkles: Sparkles,
};

/** Module groups for the phone menu. Anything not listed falls into the last group, so new modules always show up. */
const GROUPS: { title: L2; keys: string[] }[] = [
  { title: ["বিক্রি ও ক্লায়েন্ট", "Sales & clients"], keys: ["dashboard", "leads", "clients", "visa-check", "ty-ai", "call-center"] },
  { title: ["ভিসা ফাইল ও ডকুমেন্ট", "Visa files & documents"], keys: ["files", "documents", "tickets"] },
  { title: ["হিসাব ও পেমেন্ট", "Money"], keys: ["payments", "expenses", "accounts", "commissions"] },
  { title: ["টিম ও পার্টনার", "Team & partners"], keys: ["staff", "sub-agents", "tasks", "activity"] },
  { title: ["গ্রোথ ও সেটআপ", "Growth & setup"], keys: ["website", "integrations", "marketplace", "billing", "settings"] },
];

const DESC: Record<string, L2> = {
  dashboard: ["আজকের সব হিসাব এক নজরে", "Today's numbers at a glance"],
  leads: ["নতুন লিড, ফলো-আপ ও কনভার্শন", "Leads, follow-ups, conversions"],
  clients: ["ক্লায়েন্ট প্রোফাইল ও পাসপোর্ট", "Client profiles & passports"],
  "visa-check": ["ফাইল কতটা রেডি, স্কোরসহ", "Score how ready a file is"],
  "ty-ai": ["আপনার এজেন্সির নিজস্ব এআই", "Your agency's own AI"],
  "call-center": ["এআই ভয়েস কল ও ক্যাম্পেইন", "AI voice calls & campaigns"],
  files: ["ভিসা ফাইল ও প্রসেসিং স্টেজ", "Visa files & stages"],
  documents: ["ডকুমেন্ট সংগ্রহ ও যাচাই", "Collect & verify documents"],
  tickets: ["এয়ার টিকেট ও পিএনআর", "Air tickets & PNRs"],
  payments: ["ক্লায়েন্ট পেমেন্ট ও রসিদ", "Client payments & receipts"],
  expenses: ["অফিস খরচের হিসাব", "Office expenses"],
  accounts: ["লেজার ও হিসাবের খাতা", "Ledger & books"],
  commissions: ["সাব-এজেন্ট কমিশন", "Sub-agent commissions"],
  staff: ["টিম, রোল ও ইনভাইট", "Team, roles & invites"],
  "sub-agents": ["সাব-এজেন্ট নেটওয়ার্ক", "Your sub-agent network"],
  tasks: ["কাজ ভাগ ও ডেডলাইন", "Assign work & deadlines"],
  activity: ["কে কখন কী করেছে", "Who did what, when"],
  website: ["নিজের ব্র্যান্ডের ওয়েবসাইট", "Your branded website"],
  integrations: ["এপিআই কী ও এমবেড", "API keys & embeds"],
  marketplace: ["অ্যাড-অন ও এক্সপার্ট সার্ভিস", "Add-ons & expert services"],
  billing: ["প্ল্যান, ইনভয়েস ও পেমেন্ট", "Plan, invoices & payments"],
  settings: ["লোগো, রং ও এজেন্সির তথ্য", "Logo, colours & agency info"],
};

/** Every module as a card, grouped, with a lock and the plan that unlocks it on anything the agency hasn't bought. */
export default async function More({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const L = (t: L2) => (bn ? t[0] : t[1]);
  const planOf = (k: string) => {
    const p = ctx.unlock[k]?.plans?.[0];
    return p ? p[0].toUpperCase() + p.slice(1) : bn ? "অ্যাড-অন" : "Add-on";
  };
  const items = STAFF_NAV.map((n) => ({ key: n.key as string, label: L(n.label), Icon: ICONS[n.icon] ?? LayoutDashboard, locked: ctx.locked.has(n.key as string) }));
  type Item = (typeof items)[number];
  const byKey = new Map(items.map((i) => [i.key, i]));
  const used = new Set<string>();
  const groups = GROUPS.map((g) => {
    const list = g.keys.map((k) => byKey.get(k)).filter((x): x is Item => !!x);
    list.forEach((i) => used.add(i.key));
    return { title: L(g.title), items: list };
  });
  const rest = items.filter((i) => !used.has(i.key));
  if (rest.length) groups.push({ title: bn ? "আরও" : "More", items: rest });
  const total = items.length;
  const open = items.filter((i) => !i.locked).length;
  const pct = total ? Math.round((open / total) * 100) : 100;
  const plan = ctx.plan ? ctx.plan[0].toUpperCase() + ctx.plan.slice(1) : bn ? "ট্রায়াল" : "Trial";

  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="more">
      <div className="mx-auto max-w-6xl space-y-8">
        <section className="card neon-ring overflow-hidden p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="min-w-0">
              <span className="eyebrow"><Sparkles className="h-3.5 w-3.5" />{bn ? "সব মডিউল" : "All modules"}</span>
              <h1 className="h-title mt-3">{bn ? "আপনার এজেন্সির পুরো টুলকিট" : "Your agency's full toolkit"}</h1>
              <p className="mt-1.5 text-sm text-slate-500">
                {bn ? `বর্তমান প্ল্যান: ${plan} · ${total} টির মধ্যে ${open} টি চালু` : `Current plan: ${plan} · ${open} of ${total} modules unlocked`}
              </p>
            </div>
            {open < total && (
              <Link href={`${ctx.base}/billing`} className="btn-primary shrink-0"><Sparkles className="h-4 w-4" />{bn ? "আপগ্রেড করে সব খুলুন" : "Upgrade to unlock all"}</Link>
            )}
          </div>
          <div className="meter mt-5"><span style={{ width: `${pct}%` }} /></div>
        </section>

        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="group-title mb-3 px-1">{g.title}</h2>
            <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {g.items.map((i) => {
                const d = DESC[i.key];
                return (
                  <Link key={i.key} href={`${ctx.base}/${i.key}`} className={i.locked ? "tile tile-locked" : "tile"}>
                    <span className="flex items-start justify-between gap-2">
                      <span className="tile-icon"><i.Icon className="h-5 w-5" /></span>
                      {i.locked
                        ? <span className="badge badge-lock"><Lock className="h-3 w-3" />{planOf(i.key)}</span>
                        : <ArrowUpRight className="h-4 w-4 text-slate-400" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{i.label}</span>
                      {d && <span className="mt-0.5 block text-xs leading-snug text-slate-500">{L(d)}</span>}
                    </span>
                    {i.locked && <span className="mt-auto text-[11px] font-bold text-brand">{bn ? "আনলক করুন →" : "Unlock →"}</span>}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </PortalShell>
  );
}
