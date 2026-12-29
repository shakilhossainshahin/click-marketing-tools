"use client";
import { ArrowUpRight, Check, ChevronDown, Loader2, Plus, ShieldCheck, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { VisaCheck } from "@/components/visa/VisaCheck";
import { VERDICT, VISA_TYPES, type Verdict } from "@/lib/visa";
import { supabaseBrowser } from "@/lib/supabase/client";

export type VisaRow = {
  id: string; full_name: string; phone: string | null; email: string | null; destination_country: string; visa_type: string; source: string;
  score: number; verdict: Verdict; status: string; staff_note: string | null; missing: { key: string; label: string }[]; have_docs: string[];
  answers: { passport_months?: number; funds?: boolean; offer?: boolean; refused?: boolean; docs_total?: number; docs_ready?: number }; lead_id: string | null; created_at: string;
};
const STATUS: [string, string, string][] = [["new", "নতুন", "New"], ["reviewing", "দেখা হচ্ছে", "Reviewing"], ["reviewed", "রিভিউ শেষ", "Reviewed"], ["converted", "লিড হয়েছে", "Converted"], ["closed", "বন্ধ", "Closed"]];
const SOURCE: Record<string, [string, string]> = { client_portal: ["ক্লায়েন্ট পোর্টাল", "Client portal"], website: ["ওয়েবসাইট", "Website"], embed: ["এমবেড", "Embed"], staff: ["অফিস", "Walk-in"] };

/** Agency side: every visa check from the client portal, website, embeds and walk-ins, with review + convert to lead. */
export function VisaDesk({ rows, tenantId, slug, base, bn, userId }: { rows: VisaRow[]; tenantId: string; slug: string; base: string; bn: boolean; userId: string }) {
  const L = (b: string, e: string) => (bn ? b : e);
  const router = useRouter();
  const [sb] = useState(() => supabaseBrowser());
  const [filter, setFilter] = useState("all"); const [openId, setOpenId] = useState<string | null>(null); const [showNew, setShowNew] = useState(false);
  const [edit, setEdit] = useState<Record<string, { status: string; note: string }>>({});
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const list = useMemo(() => rows.filter((r) => filter === "all" || r.status === filter), [rows, filter]);
  const [weekAgo] = useState(() => Date.now() - 7 * 864e5);
  const stats: [string, number][] = [
    [L("মোট চেক", "Total checks"), rows.length],
    [L("রিভিউ বাকি", "Waiting for review"), rows.filter((r) => r.status === "new").length],
    [L("শক্তিশালী ফাইল", "Strong files"), rows.filter((r) => r.verdict === "strong").length],
    [L("এই সপ্তাহে ওয়েবসাইট থেকে", "From website this week"), rows.filter((r) => (r.source === "website" || r.source === "embed") && new Date(r.created_at).getTime() > weekAgo).length],
  ];
  const yn = (v: unknown) => (v ? L("হ্যাঁ", "Yes") : L("না", "No"));
  const typeLabel = (t: string) => VISA_TYPES.find((x) => x[0] === t)?.[bn ? 1 : 2] ?? t;
  const cur = (r: VisaRow) => edit[r.id] ?? { status: r.status, note: r.staff_note ?? "" };

  async function save(r: VisaRow) {
    const e = cur(r); setBusy(r.id); setErr("");
    const { error } = await sb.from("visa_assessments").update({ status: e.status, staff_note: e.note.trim() || null, reviewed_by: userId, reviewed_at: new Date().toISOString() }).eq("id", r.id);
    setBusy(""); if (error) { setErr(error.message); return; } router.refresh();
  }
  async function toLead(r: VisaRow) {
    setBusy(r.id); setErr("");
    const { data, error } = await sb.from("crm_leads").insert({ tenant_id: tenantId, full_name: r.full_name, phone: r.phone, email: r.email, interested_country: r.destination_country,
      source: "visa_check", service_line: r.visa_type, notes: `${L("ভিসা চেক", "Visa check")}: ${r.score}/100` }).select("id").single();
    if (error || !data) { setBusy(""); setErr(error?.message ?? "error"); return; }
    await sb.from("visa_assessments").update({ lead_id: (data as { id: string }).id, status: "converted", reviewed_by: userId, reviewed_at: new Date().toISOString() }).eq("id", r.id);
    setBusy(""); router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl"><ShieldCheck className="h-7 w-7 text-brand" />{L("ভিসা চেক ও ডকুমেন্ট মূল্যায়ন", "Visa check & assessment")}</h1>
          <p className="mt-1 text-sm text-slate-500">{L("ক্লায়েন্ট পোর্টাল, ওয়েবসাইট ও এমবেড থেকে আসা সব চেক এখানে", "Every check from your client portal, website and embeds lands here")}</p>
        </div>
        <button onClick={() => setShowNew(!showNew)} className="btn-primary w-fit">{showNew ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{showNew ? L("বন্ধ করুন", "Close") : L("অফিসে নতুন চেক", "New walk-in check")}</button>
      </div>
      {showNew && <div className="animate-fade-up"><VisaCheck slug={slug} bn={bn} mode="staff" onDone={() => router.refresh()} /></div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(([l, v]) => (
        <div key={l} className="card p-4"><p className="text-xs text-slate-500">{l}</p><p className="text-gradient mt-1 text-3xl font-extrabold">{v}</p></div>))}
      </div>

      <div className="flex flex-wrap gap-2">{[["all", "সব", "All"], ...STATUS].map(([k, b, e]) => (
        <button key={k} onClick={() => setFilter(k)}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${filter === k ? "border-[var(--brand)] bg-brand-soft text-brand" : "border-[var(--line)] text-slate-500 hover:border-[var(--brand)]"}`}>
          {bn ? b : e}{k !== "all" && <span className="ml-1 opacity-70">{rows.filter((r) => r.status === k).length}</span>}
        </button>))}
      </div>
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-500">{err}</p>}

      {list.length ? (
        <div className="card divide-y divide-[var(--line)] !p-0">
          {list.map((r) => { const v = VERDICT[r.verdict] ?? VERDICT.possible; const open = openId === r.id; const e = cur(r); return (
            <div key={r.id}>
              <button onClick={() => setOpenId(open ? null : r.id)} className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-[var(--tint-2)]">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-extrabold" style={{ color: v.color, background: `color-mix(in oklab, ${v.color} 14%, transparent)`, boxShadow: `inset 0 0 0 2px ${v.color}` }}>{r.score}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{r.full_name}</span>
                  <span className="block truncate text-xs text-slate-500">{r.destination_country} · {typeLabel(r.visa_type)}{r.phone ? ` · ${r.phone}` : ""}</span>
                </span>
                <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                  <span className="rounded-full bg-[var(--tint-2)] px-2.5 py-0.5 text-[11px] font-semibold">{(SOURCE[r.source] ?? [r.source, r.source])[bn ? 0 : 1]}</span>
                  <span className="text-[11px] text-slate-500" suppressHydrationWarning>{new Date(r.created_at).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short" })}</span>
                </span>
                <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand">{STATUS.find((s) => s[0] === r.status)?.[bn ? 1 : 2] ?? r.status}</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition ${open ? "rotate-180" : ""}`} />
              </button>
              {open && (
                <div className="grid gap-5 border-t border-[var(--line)] bg-[var(--tint-2)]/40 p-4 animate-fade-up md:grid-cols-2">
                  <div className="space-y-4 text-sm">
                    <p><span className="font-bold" style={{ color: v.color }}>{bn ? v.bn : v.en}</span> · {r.answers.docs_ready ?? r.have_docs.length}/{r.answers.docs_total ?? "—"} {L("ডকুমেন্ট প্রস্তুত", "documents ready")}</p>
                    <ul className="grid grid-cols-2 gap-2 text-xs">
                      <li className="rounded-xl border border-[var(--line)] p-2">{L("পাসপোর্ট মেয়াদ", "Passport validity")}: <b>{(r.answers.passport_months ?? 0) >= 12 ? L("১ বছর+", "1 year+") : (r.answers.passport_months ?? 0) >= 6 ? L("৬–১২ মাস", "6–12 months") : L("৬ মাসের কম", "< 6 months")}</b></li>
                      <li className="rounded-xl border border-[var(--line)] p-2">{L("ফান্ড প্রস্তুত", "Funds ready")}: <b>{yn(r.answers.funds)}</b></li>
                      <li className="rounded-xl border border-[var(--line)] p-2">{L("অফার / আমন্ত্রণ", "Offer / invitation")}: <b>{yn(r.answers.offer)}</b></li>
                      <li className="rounded-xl border border-[var(--line)] p-2">{L("আগে রিফিউজ", "Refused before")}: <b>{yn(r.answers.refused)}</b></li>
                    </ul>
                    {r.missing.length > 0 && <div><p className="text-xs font-bold text-slate-500">{L("বাকি ডকুমেন্ট", "Missing documents")}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">{r.missing.map((m) => <span key={m.key} className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-600">{m.label}</span>)}</div></div>}
                    {r.email && <p className="text-xs text-slate-500">{r.email}</p>}
                  </div>
                  <div className="space-y-3">
                    <select className="field-input" value={e.status} onChange={(ev) => setEdit({ ...edit, [r.id]: { ...e, status: ev.target.value } })}>{STATUS.map(([k, b, en]) => <option key={k} value={k}>{bn ? b : en}</option>)}</select>
                    <textarea rows={3} className="field-input" placeholder={L("ক্লায়েন্টের জন্য মতামত (ক্লায়েন্ট পোর্টালে দেখাবে)", "Feedback for the client (shown in their portal)")} value={e.note} onChange={(ev) => setEdit({ ...edit, [r.id]: { ...e, note: ev.target.value } })} />
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => save(r)} disabled={busy === r.id} className="btn-primary !py-2 text-sm">{busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{L("সেভ", "Save")}</button>
                      {r.lead_id ? <Link href={`${base}/leads`} className="btn-ghost !py-2 text-sm"><ArrowUpRight className="h-4 w-4" />{L("লিড দেখুন", "Open leads")}</Link>
                        : <button onClick={() => toLead(r)} disabled={busy === r.id} className="btn-ghost !py-2 text-sm"><UserPlus className="h-4 w-4" />{L("লিড বানান", "Make it a lead")}</button>}
                    </div>
                  </div>
                </div>
              )}
            </div>); })}
        </div>
      ) : (
        <div className="card p-10 text-center">
          <ShieldCheck className="mx-auto h-12 w-12 text-brand" />
          <p className="mt-4 font-bold">{L("এখনো কোনো ভিসা চেক আসেনি", "No visa checks yet")}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{L("ক্লায়েন্টরা পোর্টালে ‘ভিসা চেক’ ট্যাবে বা আপনার ওয়েবসাইটে চেক করলে এখানে দেখাবে। অন্য ওয়েবসাইটে বসানোর কোড ‘ওয়েবসাইট’ পাতায় আছে।", "Checks from your clients' portal tab and your website appear here. The code to add it to any other website is on the Website page.")}</p>
          <Link href={`${base}/website`} className="btn-ghost mt-5 inline-flex">{L("ওয়েবসাইটে যুক্ত করুন", "Add to my website")}<ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      )}
    </div>
  );
}
