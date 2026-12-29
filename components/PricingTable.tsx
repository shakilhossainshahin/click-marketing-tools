"use client";
import { Check, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Catalog } from "@/lib/api";
import type { Messages } from "@/lib/i18n";
import { pick } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { fill } from "@/lib/t";

/** Plan cards with a monthly/yearly toggle. Every price, saving and feature list comes from the catalogue API. */
export function PricingTable({ catalog, locale, t, popular = "growth" }: { catalog: Catalog; locale: string; t: Messages["pricing"]; popular?: string }) {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const names = Object.fromEntries(catalog.services.map((s) => [s.code, pick(s, "name", locale)]));
  const maxSave = Math.max(0, ...catalog.plans.map((p) => p.yearly_saving_pct));
  const blurb = t.planBlurb as Record<string, string>;
  return (
    <div>
      <div className="flex justify-center">
        <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 text-sm shadow-sm" role="tablist">
          {(["monthly", "yearly"] as const).map((c) => (
            <button key={c} role="tab" aria-selected={cycle === c} onClick={() => setCycle(c)}
              className={`flex items-center gap-2 rounded-full px-5 py-2 font-semibold transition ${cycle === c ? "bg-ink text-white shadow" : "text-slate-600 hover:text-ink"}`}>
              {t[c]}
              {c === "yearly" && maxSave > 0 && <span className={`rounded-full px-2 py-0.5 text-[11px] ${cycle === c ? "bg-white/20" : "bg-emerald-100 text-emerald-700"}`}>{fill(t.saveUpTo, { pct: maxSave })}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-3">
        {catalog.plans.map((p) => {
          const hot = p.code === popular;
          const price = cycle === "monthly" ? p.monthly_price : p.yearly_price;
          return (
            <div key={p.code} className={`relative flex flex-col rounded-3xl p-8 transition duration-300 ${hot ? "bg-ink text-white shadow-2xl shadow-slate-900/30 lg:-my-4 lg:py-12" : "card card-hover"}`}>
              {hot && (
                <span className="absolute -top-3.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-lg"
                  style={{ backgroundImage: "linear-gradient(135deg,var(--brand),var(--brand-2))" }}><Sparkles className="h-3.5 w-3.5" />{t.popular}</span>
              )}
              <h3 className="text-xl font-bold">{pick(p, "name", locale)}</h3>
              <p className={`mt-2 min-h-[48px] text-sm ${hot ? "text-slate-300" : "text-slate-500"}`}>{blurb[p.code] ?? ""}</p>
              <div className="mt-6 flex items-end gap-1">
                <span className="text-4xl font-extrabold tracking-tight">{formatMoney(price, p.currency, locale)}</span>
                <span className={`mb-1 text-sm ${hot ? "text-slate-400" : "text-slate-500"}`}>{cycle === "monthly" ? t.perMonth : t.perYear}</span>
              </div>
              <p className={`mt-1 h-5 text-sm font-semibold ${hot ? "text-emerald-300" : "text-emerald-600"}`}>
                {cycle === "yearly" && p.yearly_saving_pct > 0 ? fill(t.save, { pct: p.yearly_saving_pct }) : ""}
              </p>
              <Link href={`/${locale}/register?plan=${p.code}`} className={`mt-6 ${hot ? "btn-primary" : "btn-ghost"}`}>{fill(t.choose, { plan: pick(p, "name", locale) })}</Link>
              <ul className="mt-8 space-y-3 text-sm">
                {p.services.map((code) => (
                  <li key={code} className="flex items-start gap-3">
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${hot ? "bg-white/15" : "bg-brand-soft text-brand"}`}><Check className="h-3 w-3" strokeWidth={3} /></span>
                    {names[code]}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
