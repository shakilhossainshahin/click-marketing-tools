"use client";
import { Bot, BrainCircuit, Check, Loader2, MessageSquare, Phone, Plus, Sparkles, Trash2, Wand2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiPost } from "@/lib/links";
import { supabaseBrowser } from "@/lib/supabase/client";

type Skill = { id: string; name: string; kind: string; content: string; is_active: boolean; trained_at: string | null; chunk_count: number };
type Agent = { id: string; name: string; role: string; persona: string; instructions: string; language: string; channel: string; skill_ids: string[]; deployed_to: string[]; is_active: boolean };
const KINDS: [string, string, string][] = [["knowledge", "জ্ঞান (প্রসেস, দেশ, নিয়ম)", "Knowledge (process, countries, rules)"], ["faq", "প্রশ্নোত্তর", "FAQ"], ["script", "কল/মেসেজ স্ক্রিপ্ট", "Call / message script"], ["instruction", "কাজের নিয়ম", "Working rule"]];
const ROLES: [string, string, string, string][] = [
  ["manager", "ম্যানেজার", "Manager", "Act as the agency's operations manager: daily priorities, risks, follow-ups, team guidance."],
  ["sales", "সেলস / লিড ফলো-আপ", "Sales / lead follow-up", "Qualify leads, explain services and fees, book a counselling visit, never promise visas."],
  ["support", "ক্লায়েন্ট সাপোর্ট", "Client support", "Help clients understand their file stage, required documents and payments, politely."],
  ["collections", "বকেয়া আদায়", "Collections", "Politely remind clients about dues, offer payment options (bKash, bank), confirm dates."],
  ["receptionist", "রিসেপশনিস্ট (ভয়েস)", "Receptionist (voice)", "Answer calls warmly in Bangla, take name, phone, destination and service, promise a call-back."],
  ["counselor", "ভিসা কাউন্সেলর", "Visa counselor", "Explain visa routes, timelines and document checklists using the agency's knowledge."],
];
const PLACES: [string, string, string, string][] = [
  ["dashboard", "ড্যাশবোর্ড ম্যানেজার", "Dashboard manager", "chat"], ["client_portal", "ক্লায়েন্ট পোর্টাল সহকারী", "Client portal assistant", "chat"],
  ["website_chat", "ওয়েবসাইট চ্যাট", "Website chat", "chat"], ["voice_calls", "কল সেন্টার (ভয়েস)", "Call center (voice)", "voice"],
  ["lead_followup", "লিড ফলো-আপ", "Lead follow-up", "both"], ["collections", "বকেয়া আদায়", "Collections", "both"],
];
const chip = (on: boolean) => `flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-[var(--brand)] bg-brand-soft text-brand" : "border-[var(--line)] text-slate-500 hover:border-[var(--brand)]"}`;

/** TY AI: add skills -> train -> turn bots into agents -> decide where each works. */
export function TyAiStudio({ tenantId, slug, bn, aiLive }: { tenantId: string; slug: string; bn: boolean; aiLive: boolean }) {
  const [sb] = useState(() => supabaseBrowser()); const L = (b: string, e: string) => (bn ? b : e);
  const [tab, setTab] = useState<"skills" | "agents" | "test">("skills");
  const [skills, setSkills] = useState<Skill[]>([]); const [agents, setAgents] = useState<Agent[]>([]); const [err, setErr] = useState(""); const [busy, setBusy] = useState("");
  const [sk, setSk] = useState<Partial<Skill> | null>(null); const [ag, setAg] = useState<Partial<Agent> | null>(null);
  const [testAgent, setTestAgent] = useState(""); const [testQ, setTestQ] = useState(""); const [testA, setTestA] = useState("");
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([sb.from("ai_skills").select("*").eq("tenant_id", tenantId).order("created_at"), sb.from("ai_agents").select("*").eq("tenant_id", tenantId).order("created_at")]);
    setSkills((a.data ?? []) as Skill[]); setAgents((b.data ?? []) as Agent[]);
  }, [sb, tenantId]);
  useEffect(() => { load(); }, [load]);
  async function token() { return (await sb.auth.getSession()).data.session?.access_token; }
  async function saveSkill() {
    if (!sk?.name) return; setBusy("skill"); setErr("");
    const row = { tenant_id: tenantId, name: sk.name, kind: sk.kind ?? "knowledge", content: sk.content ?? "", is_active: sk.is_active ?? true };
    const r = sk.id ? await sb.from("ai_skills").update(row).eq("id", sk.id).select("id").single() : await sb.from("ai_skills").insert(row).select("id").single();
    if (r.error || !r.data) { setErr(r.error?.message ?? "error"); setBusy(""); return; }
    await apiPost("/ai/train", { skill_id: (r.data as { id: string }).id }, await token()); setBusy(""); setSk(null); load();
  }
  async function train(id: string) { setBusy(id); await apiPost("/ai/train", { skill_id: id }, await token()); setBusy(""); load(); }
  async function saveAgent() {
    if (!ag?.name) return; setBusy("agent"); setErr("");
    const row = { tenant_id: tenantId, name: ag.name, role: ag.role ?? "manager", persona: ag.persona ?? "", instructions: ag.instructions ?? "", language: ag.language ?? "bn",
      channel: ag.channel ?? "chat", skill_ids: ag.skill_ids ?? [], deployed_to: ag.deployed_to ?? [], is_active: ag.is_active ?? true };
    const r = ag.id ? await sb.from("ai_agents").update(row).eq("id", ag.id) : await sb.from("ai_agents").insert(row);
    setBusy(""); if (r.error) { setErr(r.error.message); return; } setAg(null); load();
  }
  async function del(table: "ai_skills" | "ai_agents", id: string) { if (!confirm(L("মুছে ফেলবেন?", "Delete?"))) return; await sb.from(table).delete().eq("id", id); load(); }
  async function test() {
    if (!testQ.trim()) return; setBusy("test"); setTestA("");
    const r = await apiPost<{ reply: string }>("/ai/chat", { slug, messages: [{ role: "user", content: testQ }], locale: bn ? "bn" : "en", agent_id: testAgent || null }, await token());
    setBusy(""); setTestA(r.ok ? r.data.reply : L("উত্তর পাওয়া যায়নি", "No answer"));
  }
  const toggle = (arr: string[] | undefined, v: string) => ((arr ?? []).includes(v) ? (arr ?? []).filter((x) => x !== v) : [...(arr ?? []), v]);
  const tabs: ["skills" | "agents" | "test", string, typeof Bot][] = [["skills", L("স্কিল ও ট্রেনিং", "Skills & training"), BrainCircuit], ["agents", L("বট ও এজেন্ট", "Bots & agents"), Bot], ["test", L("টেস্ট", "Test"), MessageSquare]];
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl"><Sparkles className="h-7 w-7 text-brand" />TY AI</h1>
          <p className="mt-1 text-sm text-slate-500">{L("স্কিল যোগ করুন → ট্রেন করুন → বটকে এজেন্ট বানান → কোথায় কাজ করবে ঠিক করুন", "Add skills → train → turn bots into agents → choose where each works")}</p></div>
        <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${aiLive ? "bg-emerald-400/15 text-emerald-400" : "bg-brand-soft text-brand"}`}>{aiLive ? L("এআই মডেল যুক্ত", "AI model connected") : L("এআই মডেল এখনো যুক্ত হয়নি — স্কিল ও এজেন্ট এখনই তৈরি করুন", "AI model not connected yet — build skills and agents now")}</span>
      </div>
      <div className="glass inline-flex !rounded-full p-1 text-sm">
        {tabs.map(([k, l, I]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-1.5 rounded-full px-4 py-2 font-semibold transition ${tab === k ? "bg-brand text-[var(--on-brand)]" : "text-slate-600"}`}><I className="h-4 w-4" />{l}</button>))}
      </div>
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{err}</p>}

      {tab === "skills" && (
        <section className="space-y-3">
          <button onClick={() => setSk({ kind: "knowledge", is_active: true })} className="btn-primary"><Plus className="h-4 w-4" />{L("নতুন স্কিল", "New skill")}</button>
          {sk && (
            <div className="card space-y-3 p-5">
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]"><input className="field-input" placeholder={L("স্কিলের নাম (যেমন: সৌদি ওয়ার্ক ভিসা প্রসেস)", "Skill name (e.g. Saudi work visa process)")} value={sk.name ?? ""} onChange={(e) => setSk({ ...sk, name: e.target.value })} />
                <select className="field-input sm:!w-auto" value={sk.kind} onChange={(e) => setSk({ ...sk, kind: e.target.value })}>{KINDS.map(([k, b, e]) => <option key={k} value={k}>{bn ? b : e}</option>)}</select></div>
              <textarea rows={8} className="field-input" placeholder={L("এখানে জ্ঞান লিখুন বা পেস্ট করুন: ধাপ, ফি, ডকুমেন্ট তালিকা, প্রশ্নোত্তর, স্ক্রিপ্ট…", "Write or paste knowledge: steps, fees, document lists, Q&A, scripts…")} value={sk.content ?? ""} onChange={(e) => setSk({ ...sk, content: e.target.value })} />
              <div className="flex gap-2"><button onClick={saveSkill} disabled={busy === "skill"} className="btn-primary">{busy === "skill" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}{L("সেভ ও ট্রেন", "Save & train")}</button><button onClick={() => setSk(null)} className="btn-ghost">{L("বাতিল", "Cancel")}</button></div>
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {skills.map((s) => (
              <div key={s.id} className="card p-5">
                <div className="flex items-start justify-between gap-2"><div><p className="font-bold">{s.name}</p><p className="text-xs text-slate-500">{KINDS.find((k) => k[0] === s.kind)?.[bn ? 1 : 2]}</p></div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${s.trained_at ? "bg-emerald-400/15 text-emerald-400" : "bg-brand-soft text-brand"}`}>{s.trained_at ? `${L("ট্রেনড", "Trained")} · ${s.chunk_count}` : L("ট্রেন বাকি", "Not trained")}</span></div>
                <p className="mt-3 line-clamp-3 text-sm text-slate-600">{s.content}</p>
                <div className="mt-4 flex gap-2"><button onClick={() => train(s.id)} disabled={busy === s.id} className="btn-ghost !py-2 text-xs">{busy === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}{L("আবার ট্রেন", "Retrain")}</button>
                  <button onClick={() => setSk(s)} className="btn-ghost !py-2 text-xs">{L("এডিট", "Edit")}</button><button onClick={() => del("ai_skills", s.id)} aria-label="delete" className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="h-4 w-4" /></button></div>
              </div>))}
          </div>
          {!skills.length && !sk && <div className="card p-8 text-center text-sm text-slate-500"><BrainCircuit className="mx-auto mb-3 h-10 w-10 text-brand" />{L("এখনো কোনো স্কিল নেই। আপনার প্রসেস, ফি, দেশের নিয়ম আর স্ক্রিপ্ট যোগ করুন — এআই এগুলো দিয়েই কাজ করবে।", "No skills yet. Add your processes, fees, country rules and scripts — the AI works from these.")}</div>}
        </section>
      )}

      {tab === "agents" && (
        <section className="space-y-3">
          <p className="text-sm text-slate-500">{L("একটি টেমপ্লেট বেছে বট বানান, তারপর স্কিল ও কাজের জায়গা ঠিক করে এজেন্ট বানান:", "Pick a template to create a bot, then give it skills and a place to work to make it an agent:")}</p>
          <div className="flex flex-wrap gap-2">{ROLES.map(([k, b, e, ins]) => (
            <button key={k} onClick={() => setAg({ role: k, name: bn ? b : e, instructions: ins, channel: k === "receptionist" ? "voice" : "chat", language: "bn", skill_ids: skills.map((s) => s.id), deployed_to: [] })} className="btn-ghost !py-2 text-xs"><Plus className="h-3.5 w-3.5" />{bn ? b : e}</button>))}</div>
          {ag && (
            <div className="card space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-3"><input className="field-input sm:col-span-2" placeholder={L("এজেন্টের নাম", "Agent name")} value={ag.name ?? ""} onChange={(e) => setAg({ ...ag, name: e.target.value })} />
                <select className="field-input" value={ag.channel} onChange={(e) => setAg({ ...ag, channel: e.target.value })}><option value="chat">{L("চ্যাট", "Chat")}</option><option value="voice">{L("ভয়েস কল", "Voice calls")}</option><option value="both">{L("চ্যাট + ভয়েস", "Chat + voice")}</option></select></div>
              <input className="field-input" placeholder={L("ব্যক্তিত্ব (যেমন: বিনয়ী, সংক্ষিপ্ত, বাংলায় কথা বলে)", "Persona (e.g. polite, brief, speaks Bangla)")} value={ag.persona ?? ""} onChange={(e) => setAg({ ...ag, persona: e.target.value })} />
              <textarea rows={4} className="field-input" placeholder={L("নির্দেশনা", "Instructions")} value={ag.instructions ?? ""} onChange={(e) => setAg({ ...ag, instructions: e.target.value })} />
              <div><p className="text-sm font-semibold">{L("কোন স্কিল ব্যবহার করবে", "Skills it uses")}</p><div className="mt-2 flex flex-wrap gap-2">{skills.map((s) => { const on = (ag.skill_ids ?? []).includes(s.id); return (
                <button key={s.id} onClick={() => setAg({ ...ag, skill_ids: toggle(ag.skill_ids, s.id) })} className={chip(on)}>{on && <Check className="h-3 w-3" />}{s.name}</button>); })}
                {!skills.length && <span className="text-xs text-slate-500">{L("আগে স্কিল যোগ করুন", "Add skills first")}</span>}</div></div>
              <div><p className="text-sm font-semibold">{L("ব্যবসার কোথায় কাজ করবে", "Where it works in the business")}</p><div className="mt-2 flex flex-wrap gap-2">{PLACES.map(([k, b, e, ch]) => { const on = (ag.deployed_to ?? []).includes(k); return (
                <button key={k} onClick={() => setAg({ ...ag, deployed_to: toggle(ag.deployed_to, k) })} className={chip(on)}>{ch === "voice" ? <Phone className="h-3 w-3" /> : <MessageSquare className="h-3 w-3" />}{bn ? b : e}</button>); })}</div>
                <p className="mt-2 text-xs text-slate-500">{L("ভয়েস কলের জন্য: কল সেন্টার → এআই কল এজেন্টে এই এজেন্টকে যুক্ত করুন।", "For voice calls: link this agent in Call center → AI call agents.")}</p></div>
              <div className="flex gap-2"><button onClick={saveAgent} disabled={busy === "agent"} className="btn-primary">{busy === "agent" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{L("এজেন্ট সেভ", "Save agent")}</button><button onClick={() => setAg(null)} className="btn-ghost">{L("বাতিল", "Cancel")}</button></div>
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {agents.map((a) => (
              <div key={a.id} className="card p-5">
                <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-brand">{a.channel === "voice" ? <Phone className="h-5 w-5" /> : <Bot className="h-5 w-5" />}</span>
                  <div><p className="font-bold">{a.name}</p><p className="text-xs text-slate-500">{ROLES.find((r) => r[0] === a.role)?.[bn ? 1 : 2] ?? a.role} · {a.skill_ids.length} {L("স্কিল", "skills")}</p></div></div>
                <div className="mt-3 flex flex-wrap gap-1.5">{a.deployed_to.length ? a.deployed_to.map((d) => <span key={d} className="rounded-full bg-[var(--tint-2)] px-2.5 py-1 text-[11px] font-semibold">{PLACES.find((p) => p[0] === d)?.[bn ? 1 : 2] ?? d}</span>)
                  : <span className="text-xs text-slate-500">{L("এখনো কোথাও যুক্ত নয় (শুধু বট)", "Not deployed yet (bot only)")}</span>}</div>
                <div className="mt-4 flex gap-2"><button onClick={() => setAg(a)} className="btn-ghost !py-2 text-xs">{L("এডিট", "Edit")}</button><button onClick={() => { setTestAgent(a.id); setTab("test"); }} className="btn-ghost !py-2 text-xs">{L("টেস্ট", "Test")}</button>
                  <button onClick={() => del("ai_agents", a.id)} aria-label="delete" className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="h-4 w-4" /></button></div>
              </div>))}
          </div>
        </section>
      )}

      {tab === "test" && (
        <section className="card space-y-3 p-5">
          <select className="field-input" value={testAgent} onChange={(e) => setTestAgent(e.target.value)}><option value="">{L("ড্যাশবোর্ড ম্যানেজার (ডিফল্ট)", "Dashboard manager (default)")}</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <form onSubmit={(e) => { e.preventDefault(); test(); }} className="flex gap-2"><input className="field-input" value={testQ} onChange={(e) => setTestQ(e.target.value)} placeholder={L("প্রশ্ন লিখুন…", "Ask a question…")} /><button disabled={busy === "test"} className="btn-primary">{busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}</button></form>
          {testA && <p className="whitespace-pre-line rounded-2xl bg-[var(--tint-2)] p-4 text-sm">{testA}</p>}
        </section>
      )}
    </div>
  );
}
