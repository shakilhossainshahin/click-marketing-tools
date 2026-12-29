"use client";
import { useState } from "react";
import type { Catalog } from "@/lib/api";
import type { Messages } from "@/lib/i18n";
import { pick } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { fill } from "@/lib/t";

/** Plan cards with a monthly/yearly toggle. Every number comes from the catalogue API. */
export function PricingTable({ catalog, locale, t }: { catalog: Catalog; locale: string; t: Messages["pricing"] }) {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const names = Object.fromEntries(catalog.services.map((s) => [s.code, pick(s, "name", locale)]));
  return (
    <>
      <div className="mt-8 inline-flex rounded-full bg-slate-100 p-1 text-sm" role="tablist">
        {(["monthly", "yearly"] as const).map((c) => (
          <button key={c} role="tab" aria-selected={cycle === c} onClick={() => setCycle(c)}
            className={`rounded-full px-5 py-2 ${cycle === c ? "bg-white font-semibold shadow" : "text-slate-600"}`}>
            {t[c]}
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-6 text-left md:grid-cols-3">
        {catalog.plans.map((p, i) => (
          <div key={p.code} className={`rounded-2xl border p-6 ${i === 1 ? "border-brand shadow-lg" : "border-slate-200"}`}>
            <h3 className="text-xl font-bold">{pick(p, "name", locale)}</h3>
            <p className="mt-3 text-3xl font-bold">
              {formatMoney(cycle === "monthly" ? p.monthly_price : p.yearly_price, p.currency, locale)}
              <span className="text-base font-normal text-slate-500">{cycle === "monthly" ? t.perMonth : t.perYear}</span>
            </p>
            {cycle === "yearly" && p.yearly_saving_pct > 0 && (
              <p className="mt-1 text-sm font-medium text-green-700">{fill(t.save, { pct: p.yearly_saving_pct })}</p>
            )}
            <ul className="mt-5 space-y-2 text-sm">
              {p.services.map((code) => <li key={code}>✓ {names[code]}</li>)}
            </ul>
            <button className="mt-6 w-full rounded-lg bg-brand py-2.5 font-medium text-white">
              {fill(t.choose, { plan: pick(p, "name", locale) })}
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
