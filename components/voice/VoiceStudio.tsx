"use client";
import {
  Bot, Check, Eye, Globe, Headset, Loader2, Mic, PhoneCall, PhoneIncoming, Plus, Save, Sparkles, Trash2, Wand2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiPost } from "@/lib/links";
import { supabaseBrowser } from "@/lib/supabase/client";

export type VoiceAgent = {
  id?: string; name: string; kind?: string; purpose: string; language: string; voice: string; greeting: string; instructions: string;
  goal: string | null; knowledge: string; end_message: string; transfer_number: string | null; max_call_seconds: number;
  capture_lead: boolean; use_visa_check: boolean; temperature: number; is_active: boolean; ai_agent_id: string | null;
};
export type VoiceLine = { status: string; from_number: string | null; inbound_agent_id: string | null; widget_agent_id: string | null; widget_enabled: boolean } | null;
type Status = { calls: boolean; widget: boolean; webhook: boolean };

const PURPOSES: [string, string, string, string][] = [
  ["receptionist", "রিসেপশনিস্ট", "Receptionist", "Answers calls, explains services, takes details"],
  ["lead_followup", "লিড ফলো-আপ", "Lead follow-up", "Calls new enquiries and books a visit"],
  ["payment_reminder", "পেমেন্ট রিমাইন্ডার", "Payment reminder", "Politely chases pending dues"],
  ["file_update", "ফাইল আপডেট", "File update", "Tells clients where their file stands"],
  ["visa_info", "ভিসা তথ্য", "Visa info", "Explains documents per country"],
];
// ElevenLabs premade voices (multilingual). Agencies can paste any voice id from the ElevenLabs Voice Library, e.g. a Bangla voice.
const VOICES: [string, string][] = [
  ["EXAVITQu4vr4xnSDxMaL", "Sarah — warm, female"], ["cgSgspJ2msm6clMCkdW9", "Jessica — friendly, female"], ["XrExE9yKIg1WjnnlVkGX", "Matilda — calm, female"],
  ["JBFqnCBsd6RMkjVDRZzb", "George — warm, male"], ["nPczCjzI2devNBz1zQrb", "Brian — deep, male"], ["TX3LPaxmHKxFdv7VOQHJ", "Liam — energetic, male"],
];
const isPreset = (id: string) => VOICES.some(([k]) => k === id);
const PRESET: Record<string, Partial<VoiceAgent>> = {
  receptionist: { greeting: "আসসালামু আলাইকুম! {agency}-এ কল করার জন্য ধন্যবাদ। আমি আপনাকে কীভাবে সাহায্য করতে পারি?", goal: "Answer questions and collect name, phone, destination and visa type.", end_message: "ধন্যবাদ! আমাদের একজন কনসালট্যান্ট শীঘ্রই আপনাকে কল করবেন।" },
  lead_followup: { greeting: "আসসালামু আলাইকুম! আমি {agency} থেকে বলছি। আপনি বিদেশ যাওয়ার ব্যাপারে আমাদের সাথে যোগাযোগ করেছিলেন — দুই মিনিট কথা বলা যাবে?", goal: "Qualify the enquiry (country, visa type, budget, timeline) and book an office visit.", end_message: "ধন্যবাদ, আপনার সময়ের জন্য। দেখা হবে!" },
  payment_reminder: { greeting: "আসসালামু আলাইকুম! আমি {agency} থেকে বলছি, আপনার ফাইলের পেমেন্ট নিয়ে ছোট একটা আপডেট দিতে কল করেছি।", goal: "Remind about the pending amount and get a payment date.", end_message: "ধন্যবাদ! কোনো প্রশ্ন থাকলে অফিসে কল করবেন।", capture_lead: false },
  file_update: { greeting: "আসসালামু আলাইকুম! আমি {agency} থেকে বলছি, আপনার ভিসা ফাইলের আপডেট জানাতে কল করেছি।", goal: "Share the file update and answer simple questions.", capture_lead: false },
  visa_info: { greeting: "আসসালামু আলাইকুম! কোন দেশের ভিসা নিয়ে জানতে চান?", goal: "Explain the document checklist and invite the caller to a free document check.", use_visa_check: true },
};
const blank = (agency: string): VoiceAgent => ({
  name: "Ayesha", purpose: "receptionist", language: "bn", voice: "EXAVITQu4vr4xnSDxMaL", greeting: (PRESET.receptionist.greeting ?? "").replace("{agency}", agency),
  instructions: "", goal: PRESET.receptionist.goal ?? "", knowledge: "", end_message: PRESET.receptionist.end_message ?? "", transfer_number: null,
  max_call_seconds: 300, capture_lead: true, use_visa_check: true, temperature: 0.4, is_active: true, ai_agent_id: null,
});

async function token() { const { data: { session } } = await supabaseBrowser().auth.getSession(); return session?.access_token; }

/** Voice AI studio: build agents from presets, give them knowledge, test them, and choose who answers the phone and the website. */
export function VoiceStudio({ tenantId, agency, agents: initial, line, tyAgents, status, bn }: {
  tenantId: string; agency: string; agents: VoiceAgent[]; line: VoiceLine; tyAgents: { id: string; name: string }[]; status: Status; bn: boolean;
}) {
  const router = useRouter();
  const ai = initial.filter((a) => (a.kind ?? "ai") === "ai");
  const [list, setList] = useState<VoiceAgent[]>(ai);
  const [sel, setSel] = useState<number>(ai.length ? 0 : -1);
  const [draft, setDraft] = useState<VoiceAgent>(ai[0] ?? blank(agency));
  const [tab, setTab] = useState<"basics" | "script" | "brain" | "test">("basics");
  const [busy, setBusy] = useState(""); const [note, setNote] = useState<{ ok: boolean; t: string } | null>(null);
  const [preview, setPreview] = useState(""); const [phone, setPhone] = useState("");
  const [inbound, setInbound] = useState(line?.inbound_agent_id ?? ""); const [widgetAgent, setWidgetAgent] = useState(line?.widget_agent_id ?? "");
  const [widgetOn, setWidgetOn] = useState(!!line?.widget_enabled);
  const set = <K extends keyof VoiceAgent>(k: K, v: VoiceAgent[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const L = (b: string, e: string) => (bn ? b : e);
  const flash = (ok: boolean, t: string) => { setNote({ ok, t }); setTimeout(() => setNote(null), 5000); };
  const score = useMemo(() => {
    const checks = [draft.name.length > 1, draft.greeting.length > 10, (draft.goal ?? "").length > 5, draft.knowledge.length > 40, !!draft.transfer_number, draft.capture_lead];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [draft]);

  const pick = (i: number) => { setSel(i); setDraft(list[i]); setTab("basics"); setPreview(""); };
  const create = (purpose: string) => {
    const p = PRESET[purpose] ?? {};
    const d = { ...blank(agency), ...p, purpose, greeting: (p.greeting ?? "").replace("{agency}", agency), name: PURPOSES.find((x) => x[0] === purpose)?.[2] ?? "Agent" };
    setSel(-1); setDraft(d as VoiceAgent); setTab("basics"); setPreview("");
  };
  const save = async () => {
    setBusy("save");
    const row = { ...draft, tenant_id: tenantId, kind: "ai", goal: draft.goal || null, transfer_number: draft.transfer_number || null, ai_agent_id: draft.ai_agent_id || null };
    const sb = supabaseBrowser();
    const res = draft.id ? await sb.from("call_agents").update(row).eq("id", draft.id).select().single() : await sb.from("call_agents").insert(row).select().single();
    setBusy("");
    if (res.error) { flash(false, res.error.message.includes("column") ? L("ডাটাবেস আপডেট (মাইগ্রেশন ১২) এখনো চালানো হয়নি।", "Database update (migration 12) hasn't been run yet.") : res.error.message); return; }
    const saved = res.data as VoiceAgent;
    setDraft(saved);
    setList((l) => { const n = [...l]; if (sel >= 0) n[sel] = saved; else { n.unshift(saved); setSel(0); } return n; });
    const s = await apiPost<{ status: string; detail?: string; warning?: string }>("/voice/sync", { agent_id: saved.id }, await token());
    if (s.data?.status === "synced") flash(!s.data.warning, s.data.warning ?? L("সেভ হয়েছে — ElevenLabs-এ এজেন্ট আপডেট হয়েছে", "Saved — agent updated on ElevenLabs"));
    else if (s.data?.status === "not_connected") flash(true, L("সেভ হয়েছে। ElevenLabs যুক্ত হলে এজেন্ট লাইভ হবে।", "Saved. The agent goes live once ElevenLabs is connected."));
    else flash(false, L("সেভ হয়েছে, কিন্তু ElevenLabs গ্রহণ করেনি: ", "Saved, but ElevenLabs rejected it: ") + (s.data?.detail ?? ""));
    router.refresh();
  };
  const remove = async () => {
    if (!draft.id || !confirm(L("এই এজেন্ট মুছবেন?", "Delete this agent?"))) return;
    setBusy("del"); const { error } = await supabaseBrowser().from("call_agents").delete().eq("id", draft.id); setBusy("");
    if (error) { flash(false, error.message); return; }
    const n = list.filter((a) => a.id !== draft.id); setList(n); setSel(n.length ? 0 : -1); setDraft(n[0] ?? blank(agency)); router.refresh();
  };
  const runPreview = async () => {
    if (!draft.id) { flash(false, L("আগে সেভ করুন", "Save first")); return; }
    setBusy("preview"); const r = await apiPost<{ prompt?: string }>("/voice/preview", { agent_id: draft.id }, await token()); setBusy("");
    setPreview(r.ok ? r.data.prompt ?? "" : L("প্রিভিউ পাওয়া যায়নি", "Couldn't load preview"));
  };
  const testCall = async () => {
    if (!draft.id) { flash(false, L("আগে সেভ করুন", "Save first")); return; }
    setBusy("call"); const r = await apiPost<{ status: string; detail?: string }>("/voice/test-call", { agent_id: draft.id, phone: phone.trim() }, await token()); setBusy("");
    if (r.data?.status === "calling") flash(true, L("কল যাচ্ছে — ফোনটি ধরুন!", "Calling now — pick up your phone!"));
    else if (r.data?.status === "not_connected") flash(false, L("ভয়েস লাইন এখনো যুক্ত হয়নি — প্ল্যাটফর্ম টিম যুক্ত করলেই কাজ করবে।", "Voice line isn't connected yet — it works as soon as the platform team connects it."));
    else flash(false, L("কল করা যায়নি", "Call failed") + (r.data?.detail ? `: ${r.data.detail}` : ""));
  };
  const saveLine = async () => {
    setBusy("line");
    const { error } = await supabaseBrowser().from("telephony_settings").upsert({ tenant_id: tenantId, inbound_agent_id: inbound || null, widget_agent_id: widgetAgent || null, widget_enabled: widgetOn && !!widgetAgent }, { onConflict: "tenant_id" });
    setBusy("");
    if (error) { flash(false, error.message.includes("column") ? L("মাইগ্রেশন ১২ চালানো দরকার", "Migration 12 needs to run") : error.message); return; }
    const a = await apiPost<{ status: string; detail?: string }>("/voice/assign", { tenant_id: tenantId }, await token());
    flash(a.data?.status !== "error", a.data?.status === "assigned" ? L("সেভ হয়েছে — নম্বরে এজেন্ট যুক্ত হয়েছে", "Saved — the agent now answers your number") : a.data?.status === "error" ? L("সেভ হয়েছে, কিন্তু নম্বরে এজেন্ট বসানো যায়নি", "Saved, but the number couldn't be assigned") : L("সেভ হয়েছে", "Saved"));
    router.refresh();
  };

  const tabs: [typeof tab, string, typeof Bot][] = [["basics", L("পরিচয়", "Identity"), Bot], ["script", L("স্ক্রিপ্ট", "Script"), Mic], ["brain", L("জ্ঞান ও কাজ", "Knowledge & actions"), Sparkles], ["test", L("টেস্ট", "Test"), PhoneCall]];
  const field = "field-input"; const lbl = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500";

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <aside className="space-y-4">
        <section className="card p-4">
          <p className="group-title !mt-0">{L("আপনার এজেন্ট", "Your agents")}</p>
          <ul className="mt-2 space-y-1.5">
            {list.map((a, i) => (
              <li key={a.id ?? i}>
                <button type="button" onClick={() => pick(i)} data-active={i === sel} className="side-link w-full text-left">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"><Headset className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.name}</span><span className="block truncate text-xs text-slate-500">{PURPOSES.find((p) => p[0] === a.purpose)?.[bn ? 1 : 2] ?? a.purpose}</span></span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${a.is_active ? "bg-emerald-400" : "bg-slate-400"}`} />
                </button>
              </li>
            ))}
            {!list.length && <li className="px-2 py-3 text-sm text-slate-500">{L("এখনো কোনো এজেন্ট নেই — নিচে থেকে একটি টেমপ্লেট বেছে নিন।", "No agents yet — pick a template below.")}</li>}
          </ul>
        </section>
        <section className="card p-4">
          <p className="group-title !mt-0 flex items-center gap-1.5"><Wand2 className="h-3.5 w-3.5" />{L("টেমপ্লেট থেকে নতুন", "New from template")}</p>
          <div className="mt-2 grid gap-2">
            {PURPOSES.map(([k, b, e, d]) => (
              <button key={k} type="button" onClick={() => create(k)} className="tile !p-3 text-left">
                <span className="flex items-center gap-2 text-sm font-semibold"><Plus className="h-4 w-4 text-brand" />{bn ? b : e}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{d}</span>
              </button>
            ))}
          </div>
        </section>
      </aside>

      <div className="space-y-6">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] p-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand shadow-[0_0_24px_-6px_var(--brand)]"><Bot className="h-6 w-6" /></span>
              <div className="min-w-0"><p className="truncate text-lg font-bold">{draft.name || L("নতুন এজেন্ট", "New agent")}</p>
                <div className="mt-1 flex items-center gap-2"><div className="meter w-28"><span style={{ width: `${score}%` }} /></div><span className="text-xs text-slate-500">{L("প্রস্তুতি", "Setup")} {score}%</span></div></div>
            </div>
            <div className="flex flex-wrap gap-2">
              {draft.id && <button type="button" onClick={remove} disabled={!!busy} className="btn btn-ghost !py-2 text-sm"><Trash2 className="h-4 w-4" /></button>}
              <button type="button" onClick={save} disabled={!!busy} className="btn btn-primary !py-2 text-sm">{busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{L("সেভ", "Save")}</button>
            </div>
          </div>
          <div className="flex gap-1 overflow-x-auto border-b border-[var(--line)] px-3">
            {tabs.map(([k, t, I]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-semibold transition ${tab === k ? "border-[var(--brand)] text-brand" : "border-transparent text-slate-500 hover:text-ink"}`}><I className="h-4 w-4" />{t}</button>
            ))}
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            {tab === "basics" && <>
              <label><span className={lbl}>{L("এজেন্টের নাম", "Agent name")}</span><input className={field} value={draft.name} onChange={(e) => set("name", e.target.value)} /></label>
              <label><span className={lbl}>{L("কাজ", "Role")}</span><select className={field} value={draft.purpose} onChange={(e) => set("purpose", e.target.value)}>{PURPOSES.map(([k, b, e]) => <option key={k} value={k}>{bn ? b : e}</option>)}</select></label>
              <label><span className={lbl}>{L("ভাষা", "Language")}</span><select className={field} value={draft.language} onChange={(e) => set("language", e.target.value)}><option value="bn">বাংলা</option><option value="mixed">Banglish (বাংলা + English)</option><option value="en">English</option></select></label>
              <label><span className={lbl}>{L("কণ্ঠ (ElevenLabs)", "Voice (ElevenLabs)")}</span><select className={field} value={isPreset(draft.voice) ? draft.voice : "custom"} onChange={(e) => set("voice", e.target.value === "custom" ? "" : e.target.value)}>{VOICES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}<option value="custom">{L("নিজের ভয়েস আইডি…", "Custom voice ID…")}</option></select>
                {!isPreset(draft.voice) && <input className={`${field} mt-2 font-mono text-xs`} placeholder={L("ElevenLabs Voice Library থেকে বাংলা ভয়েস আইডি", "Bangla voice ID from the ElevenLabs Voice Library")} value={draft.voice} onChange={(e) => set("voice", e.target.value.trim())} />}</label>
              <label><span className={lbl}>{L("সর্বোচ্চ কল সময়", "Max call length")}</span><select className={field} value={draft.max_call_seconds} onChange={(e) => set("max_call_seconds", Number(e.target.value))}>{[120, 180, 300, 600, 900].map((s) => <option key={s} value={s}>{s / 60} min</option>)}</select></label>
              <label><span className={lbl}>{L("স্টাইল", "Style")}</span><select className={field} value={String(draft.temperature)} onChange={(e) => set("temperature", Number(e.target.value))}><option value="0.2">{L("নির্ভুল", "Precise")}</option><option value="0.4">{L("ভারসাম্য", "Balanced")}</option><option value="0.7">{L("প্রাণবন্ত", "Lively")}</option></select></label>
              <label className="flex items-center gap-3 sm:col-span-2"><input type="checkbox" checked={draft.is_active} onChange={(e) => set("is_active", e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" /><span className="text-sm">{L("এজেন্ট চালু", "Agent is active")}</span></label>
            </>}
            {tab === "script" && <>
              <label className="sm:col-span-2"><span className={lbl}>{L("প্রথম কথা", "First sentence")}</span><textarea rows={2} className={field} value={draft.greeting} onChange={(e) => set("greeting", e.target.value)} /></label>
              <label className="sm:col-span-2"><span className={lbl}>{L("কলের লক্ষ্য", "Goal of the call")}</span><input className={field} value={draft.goal ?? ""} onChange={(e) => set("goal", e.target.value)} /></label>
              <label className="sm:col-span-2"><span className={lbl}>{L("বিশেষ নির্দেশনা", "Extra instructions")}</span><textarea rows={4} className={field} placeholder={L("যেমন: দাম জিজ্ঞেস করলে রেঞ্জ বলবেন, নির্দিষ্ট দাম অফিসে জানাবেন", "e.g. give price ranges only; exact quotes at the office")} value={draft.instructions} onChange={(e) => set("instructions", e.target.value)} /></label>
              <label className="sm:col-span-2"><span className={lbl}>{L("শেষ কথা", "Goodbye line")}</span><input className={field} value={draft.end_message} onChange={(e) => set("end_message", e.target.value)} /></label>
            </>}
            {tab === "brain" && <>
              <label className="sm:col-span-2"><span className={lbl}>{L("এজেন্সির তথ্য (এজেন্ট শুধু এটাই সত্য হিসেবে বলবে)", "Agency knowledge (the only facts the agent will state)")}</span>
                <textarea rows={8} className={field} placeholder={L("সার্ভিস, দেশ, খরচের রেঞ্জ, অফিসের ঠিকানা ও সময়, সাধারণ প্রশ্নোত্তর…", "Services, countries, price ranges, office address and hours, common Q&A…")} value={draft.knowledge} onChange={(e) => set("knowledge", e.target.value)} />
                <span className="mt-1 block text-xs text-slate-500">{draft.knowledge.length} {L("অক্ষর", "characters")}</span></label>
              <label><span className={lbl}>{L("TY AI এজেন্টের পার্সোনা যুক্ত করুন", "Use a TY AI agent's persona")}</span><select className={field} value={draft.ai_agent_id ?? ""} onChange={(e) => set("ai_agent_id", e.target.value || null)}><option value="">{L("কোনোটি না", "None")}</option>{tyAgents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
              <label><span className={lbl}>{L("মানুষের কাছে ট্রান্সফার নম্বর", "Transfer to a human (number)")}</span><input className={field} placeholder="+8801…" value={draft.transfer_number ?? ""} onChange={(e) => set("transfer_number", e.target.value)} /></label>
              <label className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--tint)] p-4"><input type="checkbox" checked={draft.capture_lead} onChange={(e) => set("capture_lead", e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" /><span><b className="text-sm">{L("CRM-এ লিড সেভ", "Save leads to CRM")}</b><span className="block text-xs text-slate-500">{L("নাম, ফোন, দেশ নিয়ে লিডস-এ যোগ করে ও স্টাফকে জানায়", "Adds name, phone, country to Leads and notifies staff")}</span></span></label>
              <label className="flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--tint)] p-4"><input type="checkbox" checked={draft.use_visa_check} onChange={(e) => set("use_visa_check", e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--brand)]" /><span><b className="text-sm">{L("ভিসা চেকলিস্ট ব্যবহার", "Use visa checklists")}</b><span className="block text-xs text-slate-500">{L("কোন কাগজ লাগবে তা লাইভ চেকলিস্ট থেকে বলে", "Reads required documents from the live checklist")}</span></span></label>
            </>}
            {tab === "test" && <>
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--tint)] p-4 sm:col-span-2">
                <p className="flex items-center gap-2 font-semibold"><PhoneCall className="h-4 w-4 text-brand" />{L("আমাকে কল করুন", "Call my phone")}</p>
                <p className="mt-1 text-xs text-slate-500">{L("এজেন্ট এখনই এই নম্বরে কল করবে — শুনে দেখুন কেমন কথা বলে।", "The agent rings this number now so you can hear it.")}</p>
                <div className="mt-3 flex flex-wrap gap-2"><input className={`${field} !w-56`} placeholder="+8801XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  <button type="button" disabled={!!busy || phone.trim().length < 8} onClick={testCall} className="btn btn-primary !py-2 text-sm">{busy === "call" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}{L("টেস্ট কল", "Test call")}</button></div>
                {!status.calls && <p className="mt-2 text-xs text-amber-600">{L("ভয়েস প্রোভাইডার এখনো যুক্ত হয়নি — সবকিছু সেটআপ করে রাখুন, যুক্ত হলেই কাজ করবে।", "Voice provider not connected yet — set everything up now; it works the moment it's connected.")}</p>}
              </div>
              <div className="sm:col-span-2">
                <button type="button" onClick={runPreview} disabled={!!busy} className="btn btn-ghost !py-2 text-sm">{busy === "preview" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}{L("এজেন্ট কী জানে দেখুন", "See what the agent knows")}</button>
                {preview && <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--line)] bg-[var(--code)] p-4 font-mono text-xs leading-relaxed">{preview}</pre>}
              </div>
            </>}
          </div>
          {note && <p className={`mx-5 mb-5 flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm ${note.ok ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-700"}`}>{note.ok ? <Check className="h-4 w-4" /> : null}{note.t}</p>}
        </section>

        <section className="card p-5">
          <h2 className="font-bold">{L("কে কল ধরবে", "Who answers")}</h2>
          <p className="mt-1 text-sm text-slate-500">{L("ইনকামিং কল ও ওয়েবসাইটের ভয়েস বাটনে কোন এজেন্ট কথা বলবে ঠিক করুন।", "Pick the agent for incoming calls and for the voice button on your website.")}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[var(--line)] p-4">
              <p className="flex items-center gap-2 text-sm font-semibold"><PhoneIncoming className="h-4 w-4 text-brand" />{L("ফোন লাইন", "Phone line")} <span className={`badge ml-auto ${line?.status === "connected" ? "badge-ok" : "badge-muted"}`}>{line?.status === "connected" ? line.from_number || "Connected" : L("যুক্ত হয়নি", "Not connected")}</span></p>
              <select className={`${field} mt-3`} value={inbound} onChange={(e) => setInbound(e.target.value)}><option value="">{L("কেউ না", "Nobody")}</option>{list.filter((a) => a.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            </div>
            <div className="rounded-2xl border border-[var(--line)] p-4">
              <p className="flex items-center gap-2 text-sm font-semibold"><Globe className="h-4 w-4 text-brand" />{L("ওয়েবসাইট ভয়েস বাটন", "Website voice button")}
                <label className="ml-auto flex items-center gap-2 text-xs"><input type="checkbox" checked={widgetOn} onChange={(e) => setWidgetOn(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />{widgetOn ? L("চালু", "On") : L("বন্ধ", "Off")}</label></p>
              <select className={`${field} mt-3`} value={widgetAgent} onChange={(e) => setWidgetAgent(e.target.value)}><option value="">{L("এজেন্ট বাছুন", "Choose agent")}</option>{list.filter((a) => a.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              {!status.widget && <p className="mt-2 text-xs text-slate-500">{L("প্ল্যাটফর্মে ElevenLabs যুক্ত হলে বাটন দেখা যাবে।", "The button appears once the platform connects ElevenLabs.")}</p>}
            </div>
          </div>
          <button type="button" onClick={saveLine} disabled={!!busy} className="btn btn-primary mt-4 !py-2 text-sm">{busy === "line" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{L("সেভ", "Save")}</button>
        </section>
      </div>
    </div>
  );
}
