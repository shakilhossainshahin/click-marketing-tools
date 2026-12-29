import { BarChart3, Bell, Bot, CheckCircle2, FileText, LayoutDashboard, Network, Search, Users, Wallet } from "lucide-react";
import type { Messages } from "@/lib/i18n";

const NAV_ICONS = [LayoutDashboard, Users, Users, FileText, Wallet, Network, BarChart3];
const STATUS = ["bg-amber-400/15 text-amber-300", "bg-emerald-400/15 text-emerald-300", "bg-sky-400/15 text-sky-300"];

/** Browser-framed product preview built in HTML so it stays sharp and re-themes with the brand colours. */
export function DashboardMockup({ m }: { m: Messages["mock"] }) {
  const bars = [92, 68, 54, 38, 24];
  return (
    <div className="relative">
      <div className="glass overflow-hidden !rounded-2xl">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-[var(--tint)] px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-3 truncate rounded-md bg-[var(--tint)] px-3 py-1 text-[11px] text-slate-500 ring-1 ring-slate-200">🔒 {m.url}</span>
        </div>
        <div className="flex text-[11px] text-slate-700">
          <aside className="hidden w-40 shrink-0 flex-col gap-0.5 border-r border-slate-100 p-3 sm:flex">
            <div className="mb-3 flex items-center gap-2 px-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-[10px] font-bold text-white">DV</span>
              <span className="truncate font-semibold">{m.agency}</span>
            </div>
            {m.nav.map((n, i) => {
              const I = NAV_ICONS[i] ?? LayoutDashboard;
              return <div key={n} className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${i === 0 ? "bg-brand-soft font-semibold text-brand" : "text-slate-500"}`}><I className="h-3.5 w-3.5" />{n}</div>;
            })}
          </aside>
          <div className="min-w-0 flex-1 space-y-3 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 rounded-md bg-[var(--tint)] px-2.5 py-1.5 text-slate-400 ring-1 ring-slate-200"><Search className="h-3 w-3" />Search…</div>
              <div className="flex items-center gap-2"><Bell className="h-4 w-4 text-slate-400" /><span className="h-6 w-6 rounded-full bg-gradient-to-br from-amber-300 to-rose-400" /></div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {m.kpis.map(([label, value, delta]) => (
                <div key={label} className="rounded-xl bg-[var(--tint)] p-3 ring-1 ring-slate-100">
                  <p className="truncate text-slate-500">{label}</p>
                  <p className="mt-1 text-base font-bold text-ink">{value}</p>
                  <p className="text-[10px] font-semibold text-emerald-300">{delta}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              <div className="col-span-2 rounded-xl bg-[var(--tint)] p-3 ring-1 ring-slate-100">
                <p className="font-semibold">{m.pipeline}</p>
                <div className="mt-3 space-y-2">
                  {m.stages.map((s, i) => (
                    <div key={s}>
                      <div className="flex justify-between text-[10px] text-slate-500"><span>{s}</span><span>{bars[i]}</span></div>
                      <div className="mt-0.5 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full" style={{ width: `${bars[i]}%`, backgroundImage: "linear-gradient(90deg,var(--brand),var(--brand-2))" }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="col-span-3 rounded-xl bg-[var(--tint)] p-3 ring-1 ring-slate-100">
                <p className="font-semibold">{m.recent}</p>
                <ul className="mt-2 divide-y divide-slate-100">
                  {m.rows.map(([name, trip, status], i) => (
                    <li key={name} className="flex items-center justify-between gap-2 py-1.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[10px] font-bold text-brand">{name[0]}</span>
                        <div className="min-w-0"><p className="truncate font-medium">{name}</p><p className="truncate text-[10px] text-slate-400">{trip}</p></div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS[i]}`}>{status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -left-6 bottom-10 hidden w-60 glass animate-float !rounded-2xl !bg-[var(--panel)] p-3.5 text-xs md:block">
        <div className="flex items-center gap-2 font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-2-soft text-brand-2"><Bot className="h-3.5 w-3.5" /></span>{m.ai}</div>
        <p className="mt-2 leading-relaxed text-slate-600">{m.aiText}</p>
      </div>
      <div className="absolute -right-5 -top-5 hidden glass animate-float !rounded-2xl !bg-[var(--panel)] px-4 py-3 text-xs [animation-delay:1.5s] md:block">
        <div className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-400" /><div><p className="text-slate-500">{m.paid}</p><p className="text-sm font-bold">{m.paidAmount}</p></div></div>
      </div>
    </div>
  );
}

export function ChatMockup({ chat, title }: { chat: string[][]; title: string }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-2-soft text-brand-2"><Bot className="h-5 w-5" /></span>
        <div><p className="text-sm font-semibold">{title}</p><p className="flex items-center gap-1.5 text-xs text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />online</p></div>
      </div>
      <div className="space-y-4 bg-slate-50/70 p-5 text-sm">
        {chat.map(([who, text], i) => (
          <div key={i} className={`flex ${who === "user" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[85%] rounded-2xl px-4 py-3 leading-relaxed ${who === "user" ? "rounded-br-md bg-brand text-[var(--on-brand)]" : "rounded-bl-md bg-[var(--tint)] shadow-sm ring-1 ring-slate-100"}`}>{text}</p>
          </div>
        ))}
        <div className="flex gap-2 pt-1">
          {["✓", "✎", "↗"].map((s) => <span key={s} className="rounded-full bg-[var(--tint)] px-3 py-1 text-xs text-slate-500 ring-1 ring-slate-200">{s}</span>)}
        </div>
      </div>
    </div>
  );
}

export function AgentsMockup({ agents }: { agents: string[][] }) {
  const pct = [100, 66, 42];
  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Sub-agents</p><span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">+3 this month</span>
      </div>
      <ul className="mt-5 space-y-4">
        {agents.map(([name, files, amount], i) => (
          <li key={name}>
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft font-bold text-brand">{name[0]}</span>
                <div><p className="font-medium">{name}</p><p className="text-xs text-slate-500">{files}</p></div>
              </div>
              <p className="font-semibold">{amount}</p>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand" style={{ width: `${pct[i]}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
