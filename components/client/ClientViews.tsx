import { FileText, Wallet } from "lucide-react";
import { STAGES } from "@/lib/modules";
import { formatMoney } from "@/lib/money";

type Ev = { note: string; stage: string; created_at: string };
type App = { id: string; file_no: string; destination_country: string; visa_type: string | null; stage: string; total_fee: number; currency: string; expected_departure: string | null; application_events: Ev[] };
const FLOW = STAGES.filter((s) => !["completed", "cancelled"].includes(s.value));
const stageLabel = (v: string, bn: boolean) => { const s = STAGES.find((x) => x.value === v); return s ? (bn ? s.label[0] : s.label[1]) : v; };

export function ClientFiles({ apps, bn, agency }: { apps: App[]; bn: boolean; agency: string }) {
  if (!apps.length) return (
    <div className="card p-10 text-center"><FileText className="mx-auto h-10 w-10 text-slate-400" /><p className="mt-4 text-lg font-bold">{bn ? "এখনো কোনো ফাইল নেই" : "No files yet"}</p>
      <p className="mx-auto mt-2 max-w-sm text-slate-500">{bn ? `${agency} আপনার ফাইল খুললে এখানে প্রতিটি ধাপ দেখবেন।` : `When ${agency} opens your file you'll follow every step here.`}</p></div>);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "আমার ফাইল" : "My files"}</h1>
      {apps.map((a) => {
        const idx = Math.max(0, FLOW.findIndex((s) => s.value === a.stage));
        const done = a.stage === "completed";
        const events = [...(a.application_events ?? [])].sort((x, y) => y.created_at.localeCompare(x.created_at));
        return (
          <section key={a.id} className="card overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-[var(--line)] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-mono text-xs text-slate-500">{a.file_no}</p><p className="text-xl font-extrabold">{a.destination_country}{a.visa_type ? ` · ${a.visa_type}` : ""}</p></div>
              <span className="w-fit rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand shadow-[0_0_20px_-8px_var(--brand)]">{stageLabel(a.stage, bn)}</span>
            </div>
            <div className="p-5">
              <ol className="grid grid-cols-7 gap-1.5">
                {FLOW.map((s, i) => (
                  <li key={s.value}><div className={`h-2 rounded-full ${done || i <= idx ? "bg-brand shadow-[0_0_10px_var(--brand)]" : "bg-[var(--tint-2)]"}`} />
                    <p className={`mt-2 hidden text-center text-[11px] sm:block ${done || i <= idx ? "font-semibold text-brand" : "text-slate-500"}`}>{bn ? s.label[0] : s.label[1]}</p></li>
                ))}
              </ol>
              <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <p><span className="text-slate-500">{bn ? "মোট ফি" : "Total fee"}: </span><b>{formatMoney(a.total_fee, a.currency, bn ? "bn" : "en")}</b></p>
                {a.expected_departure && <p><span className="text-slate-500">{bn ? "সম্ভাব্য ফ্লাইট" : "Expected departure"}: </span><b>{new Date(a.expected_departure).toLocaleDateString(bn ? "bn-BD" : "en-GB")}</b></p>}
              </div>
              {events.length > 0 && (
                <ul className="mt-5 space-y-3 border-l-2 border-[var(--line)] pl-4">
                  {events.map((e, i) => (
                    <li key={i} className="relative text-sm"><span className="glow-dot absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand" />
                      <p className="font-medium">{e.note}</p><p className="text-xs text-slate-500">{new Date(e.created_at).toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}</p></li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

type Pay = { id: string; amount: number; currency: string; method: string; reference: string | null; paid_at: string };
export function ClientPayments({ pays, fee, bn }: { pays: Pay[]; fee: number; bn: boolean }) {
  const loc = bn ? "bn" : "en"; const paid = pays.reduce((a, p) => a + p.amount, 0); const due = Math.max(0, fee - paid);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "পেমেন্ট" : "Payments"}</h1>
      <div className="grid grid-cols-3 gap-3">
        {[[bn ? "মোট ফি" : "Total fee", fee], [bn ? "পরিশোধ" : "Paid", paid], [bn ? "বাকি" : "Due", due]].map(([l, v], i) => (
          <div key={String(l)} className={`card p-4 ${i === 2 && due > 0 ? "neon-ring" : ""}`}><p className="text-xs text-slate-500">{l}</p><p className="mt-2 text-lg font-extrabold sm:text-2xl">{formatMoney(Number(v), "BDT", loc)}</p></div>
        ))}
      </div>
      <section className="card p-5">
        <h2 className="font-bold">{bn ? "পেমেন্ট হিস্টরি" : "Payment history"}</h2>
        {pays.length ? (
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {pays.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand"><Wallet className="h-4 w-4" /></span>
                  <span><span className="block font-semibold capitalize">{p.method}</span><span className="text-xs text-slate-500">{new Date(p.paid_at).toLocaleDateString(bn ? "bn-BD" : "en-GB")}{p.reference ? ` · ${p.reference}` : ""}</span></span></span>
                <b className="tabular-nums">{formatMoney(p.amount, p.currency, loc)}</b>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-slate-500">{bn ? "এখনো কোনো পেমেন্ট নেই।" : "No payments yet."}</p>}
      </section>
    </div>
  );
}
