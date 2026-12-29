"use client";
import { Check, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { VisaConfig, VisaDoc } from "@/components/visa/VisaCheck";
import { supabaseBrowser } from "@/lib/supabase/client";

const TYPES: [string, string][] = [["work", "Work"], ["student", "Student"], ["visit", "Visit"]];
const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-[var(--brand)] bg-brand-soft text-brand" : "border-[var(--line)] text-slate-500 hover:border-[var(--brand)]"}`;
const newKey = () => "d" + Math.random().toString(36).slice(2, 9);
const tidy = (m: Record<string, VisaDoc[]>) => { const out: Record<string, VisaDoc[]> = {}; for (const [k, v] of Object.entries(m)) { const f = v.filter((d) => d.bn.trim() || d.en.trim()); if (f.length) out[k] = f; } return out; };

function Rows({ docs, onChange, withTypes }: { docs: VisaDoc[]; onChange: (d: VisaDoc[]) => void; withTypes?: boolean }) {
  const set = (i: number, patch: Partial<VisaDoc>) => onChange(docs.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  return (
    <div className="space-y-2">
      {docs.map((d, i) => (
        <div key={d.key} className="grid gap-2 rounded-2xl border border-[var(--line)] p-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-center">
          <input className="field-input !py-2 text-sm" value={d.bn} placeholder="বাংলা নাম" onChange={(e) => set(i, { bn: e.target.value })} />
          <input className="field-input !py-2 text-sm" value={d.en} placeholder="English name" onChange={(e) => set(i, { en: e.target.value })} />
          <select className="field-input !py-2 text-sm sm:!w-auto" value={d.weight ?? 1} onChange={(e) => set(i, { weight: Number(e.target.value) })}>
            <option value={1}>Weight 1</option><option value={2}>Weight 2</option><option value={3}>Weight 3 · key</option>
          </select>
          <button type="button" aria-label="Remove" onClick={() => onChange(docs.filter((_, j) => j !== i))} className="justify-self-end rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
          {withTypes && (
            <div className="flex flex-wrap items-center gap-1.5 sm:col-span-4"><span className="text-xs text-slate-500">Applies to:</span>{TYPES.map(([k, l]) => {
              const all = !d.types?.length; const on = all || (d.types ?? []).includes(k);
              return <button type="button" key={k} className={chip(on)} onClick={() => {
                const curr = all ? TYPES.map((t) => t[0]) : d.types ?? [];
                const nx = curr.includes(k) ? curr.filter((x) => x !== k) : [...curr, k];
                set(i, { types: nx.length === TYPES.length || nx.length === 0 ? undefined : nx });
              }}>{l}</button>; })}</div>
          )}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...docs, { key: newKey(), bn: "", en: "", weight: 1 }])} className="btn-ghost !py-2 text-xs"><Plus className="h-3.5 w-3.5" />Add document</button>
    </div>
  );
}

/** Platform admin: the master checklists every agency's visa check uses (client portal, website, embeds). */
export function VisaChecklistEditor({ initial }: { initial: VisaConfig | null }) {
  const [cfg, setCfg] = useState<VisaConfig>({ countries: initial?.countries ?? [], types: { work: [], student: [], visit: [], ...(initial?.types ?? {}) }, extras: initial?.extras ?? {} });
  const [tab, setTab] = useState("work"); const [newC, setNewC] = useState(""); const [extraC, setExtraC] = useState(initial?.countries?.[0] ?? "");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  function addCountry() { const c = newC.trim(); if (c && !cfg.countries.includes(c)) setCfg({ ...cfg, countries: [...cfg.countries, c] }); setNewC(""); }
  async function save() {
    setBusy(true); setMsg(null);
    const clean: VisaConfig = { countries: cfg.countries, types: { work: [], student: [], visit: [], ...tidy(cfg.types) }, extras: tidy(cfg.extras ?? {}) };
    const { error } = await supabaseBrowser().rpc("set_visa_checklists", { p: clean });
    setBusy(false); setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Saved — every agency's visa check uses this now." });
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold">Countries in the picker</p>
        <div className="mt-2 flex flex-wrap gap-1.5">{cfg.countries.map((c) => (
          <span key={c} className="flex items-center gap-1 rounded-full bg-[var(--tint-2)] py-1 pl-3 pr-1 text-xs font-semibold">{c}
            <button type="button" aria-label={`Remove ${c}`} onClick={() => setCfg({ ...cfg, countries: cfg.countries.filter((x) => x !== c) })} className="rounded-full p-0.5 hover:bg-red-500/10 hover:text-red-500"><X className="h-3 w-3" /></button></span>))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); addCountry(); }} className="mt-2 flex max-w-sm gap-2"><input className="field-input !py-2 text-sm" value={newC} onChange={(e) => setNewC(e.target.value)} placeholder="Add a country" /><button className="btn-ghost !py-2 text-xs"><Plus className="h-3.5 w-3.5" />Add</button></form>
      </div>
      <div>
        <p className="text-sm font-semibold">Documents by visa type</p>
        <div className="mt-2 flex gap-2">{TYPES.map(([k, l]) => <button type="button" key={k} onClick={() => setTab(k)} className={chip(tab === k)}>{l} · {(cfg.types[k] ?? []).length}</button>)}</div>
        <div className="mt-3"><Rows docs={cfg.types[tab] ?? []} onChange={(d) => setCfg({ ...cfg, types: { ...cfg.types, [tab]: d } })} /></div>
      </div>
      <div>
        <p className="text-sm font-semibold">Extra documents for one country</p>
        <select className="field-input mt-2 max-w-sm" value={extraC} onChange={(e) => setExtraC(e.target.value)}>{cfg.countries.map((c) => <option key={c} value={c}>{c} · {(cfg.extras?.[c] ?? []).length}</option>)}</select>
        {extraC && <div className="mt-3"><Rows withTypes docs={cfg.extras?.[extraC] ?? []} onChange={(d) => setCfg({ ...cfg, extras: { ...(cfg.extras ?? {}), [extraC]: d } })} /></div>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy} className="btn-primary">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save checklists</button>
        {msg && <span className={`flex items-center gap-1 text-sm ${msg.ok ? "text-emerald-500" : "text-red-500"}`}>{msg.ok && <Check className="h-4 w-4" />}{msg.text}</span>}
      </div>
    </div>
  );
}
