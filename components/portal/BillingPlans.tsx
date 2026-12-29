"use client";
import { Check } from "lucide-react";
import { useState } from "react";
import { Checkout, type PayInfo } from "@/components/portal/Checkout";
import { formatMoney } from "@/lib/money";

type Plan = { code: string; name_bn: string; name_en: string; monthly_price: number; yearly_price: number };
export function BillingPlans({ plans, services, current, tenantId, pay, bn }: { plans: Plan[]; services: { code: string; name_bn: string; name_en: string; included_in_plans: string[]; category: string }[];
  current: string; tenantId: string; pay: PayInfo; bn: boolean }) {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly"); const loc = bn ? "bn" : "en";
  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-bold">{bn ? "প্ল্যান বদলান" : "Change plan"}</h2>
        <div className="glass inline-flex w-fit !rounded-full p-1 text-sm">{(["monthly", "yearly"] as const).map((c) => (
          <button key={c} onClick={() => setCycle(c)} className={`rounded-full px-4 py-2 font-semibold ${cycle === c ? "bg-brand text-[var(--on-brand)]" : "text-slate-600"}`}>{c === "monthly" ? (bn ? "মাসিক" : "Monthly") : (bn ? "বাৎসরিক" : "Yearly")}</button>))}</div>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {plans.map((p) => { const cur = p.code === current; const price = cycle === "monthly" ? p.monthly_price : p.yearly_price; return (
          <div key={p.code} className={`card flex flex-col p-6 ${cur ? "neon-ring" : "card-hover"}`}>
            <div className="flex items-center justify-between"><h3 className="text-lg font-bold">{bn ? p.name_bn : p.name_en}</h3>{cur && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">{bn ? "বর্তমান" : "Current"}</span>}</div>
            <p className="mt-3 text-3xl font-extrabold">{formatMoney(price, "BDT", loc)}<span className="text-sm font-normal text-slate-500">{cycle === "monthly" ? (bn ? "/মাস" : "/mo") : (bn ? "/বছর" : "/yr")}</span></p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">{services.filter((s) => s.included_in_plans.includes(p.code)).map((s) => <li key={s.code} className="flex items-center gap-2"><Check className="h-4 w-4 text-brand" />{bn ? s.name_bn : s.name_en}</li>)}</ul>
            <div className="mt-6"><Checkout tenantId={tenantId} items={[{ type: "plan", code: p.code }]} cycle={cycle} pay={pay} bn={bn} primary={!cur}
              label={cur ? (bn ? "নবায়ন করুন" : "Renew") : (bn ? "এই প্ল্যান নিন" : "Choose this plan")} /></div>
          </div>); })}
      </div>
    </section>
  );
}
