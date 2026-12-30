"use client";
import { ChevronDown, FileAudio, PhoneCall, PhoneIncoming, Search, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

export type CallRow = {
  id: string; phone: string; status: string; direction: string; duration_sec: number | null; outcome: string | null; summary: string | null;
  transcript: string | null; recording_url: string | null; created_at: string; lead_id: string | null; ended_reason?: string | null;
  call_agents: { name: string } | null; crm_leads: { full_name: string } | null; clients: { full_name: string } | null;
};
const TONE: Record<string, string> = { completed: "badge-ok", ringing: "badge-warn", in_progress: "badge-warn", queued: "badge-muted", no_answer: "badge-bad", busy: "badge-bad", failed: "badge-bad", cancelled: "badge-muted" };
const fmt = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "—");

/** Searchable call list; tap a call to read the AI summary and transcript and play the recording. */
export function CallLog({ calls, bn, base }: { calls: CallRow[]; bn: boolean; base: string }) {
  const [q, setQ] = useState(""); const [st, setSt] = useState("all"); const [dir, setDir] = useState("all"); const [open, setOpen] = useState<string | null>(null);
  const L = (b: string, e: string) => (bn ? b : e);
  const rows = useMemo(() => calls.filter((c) => (st === "all" || c.status === st) && (dir === "all" || c.direction === dir)
    && (!q || [c.phone, c.crm_leads?.full_name, c.clients?.full_name, c.summary].some((x) => (x ?? "").toLowerCase().includes(q.toLowerCase())))), [calls, q, st, dir]);
  const talked = calls.filter((c) => c.status === "completed").length;
  const leads = calls.filter((c) => c.outcome === "lead_captured").length;
  const mins = Math.round(calls.reduce((n, c) => n + (c.duration_sec ?? 0), 0) / 60);
  return (
    <div className="space-y-4">
      <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([[L("মোট কল", "Calls"), calls.length], [L("কথা হয়েছে", "Talked"), talked], [L("এআই লিড", "AI leads"), leads], [L("মিনিট", "Minutes"), mins]] as [string, number][]).map(([l, v]) => (
          <div key={l} className="kpi"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{l}</p><p className="text-gradient mt-1 text-2xl font-extrabold">{v}</p></div>
        ))}
      </div>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <span className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("নম্বর, নাম বা সারাংশ খুঁজুন", "Search number, name or summary")} className="field-input !py-2 !pl-9 text-sm" /></span>
        <select value={st} onChange={(e) => setSt(e.target.value)} className="field-input !w-auto !py-2 text-sm"><option value="all">{L("সব অবস্থা", "All statuses")}</option>{Object.keys(TONE).map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
        <select value={dir} onChange={(e) => setDir(e.target.value)} className="field-input !w-auto !py-2 text-sm"><option value="all">{L("সব কল", "All calls")}</option><option value="outbound">{L("আউটগোয়িং", "Outgoing")}</option><option value="inbound">{L("ইনকামিং ও ওয়েব", "Incoming & web")}</option></select>
      </div>
      <ul className="card divide-y divide-[var(--line-soft)] overflow-hidden">
        {rows.map((c) => {
          const who = c.crm_leads?.full_name ?? c.clients?.full_name ?? c.phone; const isOpen = open === c.id;
          return (
            <li key={c.id}>
              <button type="button" onClick={() => setOpen(isOpen ? null : c.id)} className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-[var(--tint)]">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${c.direction === "inbound" ? "bg-emerald-500/10 text-emerald-500" : "bg-brand-soft text-brand"}`}>{c.direction === "inbound" ? <PhoneIncoming className="h-5 w-5" /> : <PhoneCall className="h-5 w-5" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{who}</span>
                  <span className="block truncate text-xs text-slate-500">{c.phone} · {c.call_agents?.name ?? "—"} · {new Date(c.created_at).toLocaleString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {fmt(c.duration_sec)}</span></span>
                {c.outcome === "lead_captured" && <span className="badge badge-ok hidden sm:inline-flex"><UserPlus className="h-3 w-3" />{L("লিড", "Lead")}</span>}
                <span className={`badge ${TONE[c.status] ?? "badge-muted"} capitalize`}>{c.status.replace("_", " ")}</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="space-y-3 bg-[var(--tint)] px-4 pb-4 pt-1 text-sm">
                  {c.summary && <div><p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><Sparkles className="h-3.5 w-3.5" />{L("এআই সারাংশ", "AI summary")}</p><p className="mt-1">{c.summary}</p></div>}
                  {c.recording_url && <div><p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><FileAudio className="h-3.5 w-3.5" />{L("রেকর্ডিং", "Recording")}</p><audio controls preload="none" src={c.recording_url} className="mt-1 w-full" /></div>}
                  {c.transcript && <details><summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-slate-500">{L("ট্রান্সক্রিপ্ট", "Transcript")}</summary><pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 font-sans text-xs leading-relaxed">{c.transcript}</pre></details>}
                  {!c.summary && !c.transcript && !c.recording_url && <p className="text-slate-500">{L("কল শেষ হলে সারাংশ ও ট্রান্সক্রিপ্ট এখানে আসবে।", "Summary and transcript appear here when the call ends.")}</p>}
                  {c.lead_id && <Link href={`${base}/leads`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand"><UserPlus className="h-3.5 w-3.5" />{L("লিড দেখুন", "Open leads")}</Link>}
                </div>
              )}
            </li>
          );
        })}
        {!rows.length && <li className="p-10 text-center text-sm text-slate-500">{calls.length ? L("কোনো কল মেলেনি", "No calls match") : L("এখনো কোনো কল নেই — একটি এজেন্ট বানিয়ে টেস্ট কল দিন।", "No calls yet — build an agent and make a test call.")}</li>}
      </ul>
    </div>
  );
}
