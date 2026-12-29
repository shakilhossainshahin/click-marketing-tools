"use client";
import { CheckCircle2, FileText, Upload, Wallet } from "lucide-react";
import { useState } from "react";
import { themeVars } from "@/lib/theme";

const PRESETS = [
  { name: "Neon", brand: "#ff7a1a", brand2: "#ffb347" },
  { name: "Royal", brand: "#2563eb", brand2: "#7c3aed" },
  { name: "Emerald", brand: "#059669", brand2: "#0d9488" },
  { name: "Crimson", brand: "#dc2626", brand2: "#ea580c" },
  { name: "Cyan", brand: "#06b6d4", brand2: "#22d3ee" },
  { name: "Orchid", brand: "#c026d3", brand2: "#7c3aed" },
];

/** Live demo of dynamic theming: the same portal UI re-colours from a brand colour, exactly like agency portals do. */
export function BrandPlayground({ label, agency }: { label: string; agency: string }) {
  const [p, setP] = useState(PRESETS[0]);
  return (
    <div style={themeVars(p)} className="transition-colors">
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 text-white transition-colors duration-500" style={{ backgroundImage: "linear-gradient(135deg,var(--brand),var(--brand-2))" }}>
          <div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--tint-2)] text-xs font-bold">SV</span><span className="font-semibold">{agency}</span></div>
          <span className="rounded-full bg-[var(--tint-2)] px-3 py-1 text-xs">sylhet-visa.clickmarketingtools.com</span>
        </div>
        <div className="grid grid-cols-3 gap-3 p-5">
          {[[FileText, "68%"], [Upload, "4/5"], [Wallet, "৳12k"]].map(([I, v], i) => {
            const Ic = I as typeof FileText;
            return (
              <div key={i} className="rounded-xl bg-brand-soft p-3 transition-colors duration-500">
                <Ic className="h-4 w-4 text-brand" /><p className="mt-2 text-lg font-bold text-brand">{v as string}</p>
              </div>
            );
          })}
          <div className="col-span-3 space-y-2">
            {[90, 60, 30].map((w, i) => (
              <div key={i} className="flex items-center gap-2 text-xs text-slate-500">
                <CheckCircle2 className={`h-4 w-4 ${i < 2 ? "text-brand" : "text-slate-300"}`} />
                <div className="h-2 flex-1 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand transition-all duration-500" style={{ width: `${w}%` }} /></div>
              </div>
            ))}
          </div>
          <button className="btn-primary col-span-3 !py-2.5">Continue</button>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium text-slate-600">{label}</span>
        {PRESETS.map((x) => (
          <button key={x.name} aria-label={x.name} onClick={() => setP(x)}
            className={`h-8 w-8 rounded-full transition hover:scale-110 ${p.name === x.name ? "ring-2 ring-[var(--brand)] ring-offset-2 ring-offset-transparent" : ""}`}
            style={{ backgroundImage: `linear-gradient(135deg, ${x.brand}, ${x.brand2})` }} />
        ))}
      </div>
    </div>
  );
}
