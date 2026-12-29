"use client";
import { Bot, Loader2, Send, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiPost } from "@/lib/links";
import { supabaseBrowser } from "@/lib/supabase/client";

type M = { role: "user" | "assistant"; content: string };
/** Floating AI assistant (bottom-right). Staff: business manager over live data. Clients: help with their own file. */
export function AiWidget({ slug, base, bn, staff, canTrain }: { slug: string; base: string; bn: boolean; staff: boolean; canTrain: boolean }) {
  const [open, setOpen] = useState(false); const [msgs, setMsgs] = useState<M[]>([]); const [q, setQ] = useState(""); const [busy, setBusy] = useState(false);
  const [agent, setAgent] = useState<string | null>(null); const [live, setLive] = useState(true); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  const prompts = staff
    ? (bn ? ["আজ কী করা দরকার?", "কার কাছে বকেয়া আছে?", "কী কী সংযোগ দিতে হবে?", "পুরোনো লিডগুলো কী অবস্থায়?"] : ["What needs attention today?", "Who has dues?", "Which connections do I need?", "How are my leads doing?"])
    : (bn ? ["আমার ফাইল কোন ধাপে?", "কোন ডকুমেন্ট বাকি?", "কত টাকা পরিশোধ করেছি?"] : ["What stage is my file at?", "Which documents are missing?", "How much have I paid?"]);
  async function ask(text: string) {
    if (!text.trim()) return;
    const next = [...msgs, { role: "user" as const, content: text.trim() }]; setMsgs(next); setQ(""); setBusy(true);
    const { data: { session } } = await supabaseBrowser().auth.getSession();
    const r = await apiPost<{ connected: boolean; reply: string | null; agent?: string | null }>("/ai/chat", { slug, messages: next, locale: bn ? "bn" : "en", deployment: staff ? "dashboard" : "client_portal" }, session?.access_token);
    setBusy(false); setLive(r.ok ? r.data.connected : true); if (r.ok) setAgent(r.data.agent ?? null);
    setMsgs([...next, { role: "assistant", content: r.ok && r.data.reply ? r.data.reply : (bn ? "দুঃখিত, এখন উত্তর দিতে পারছি না।" : "Sorry, I can't answer right now.") }]);
  }
  return (
    <>
      <button onClick={() => setOpen(!open)} aria-label="AI assistant"
        className="fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full text-[var(--on-brand)] shadow-[0_10px_40px_-6px_var(--brand)] transition hover:scale-105 lg:bottom-6 lg:right-6"
        style={{ backgroundImage: "linear-gradient(135deg,var(--brand-2),var(--brand),var(--accent))" }}>
        {open ? <X className="h-6 w-6" /> : <Bot className="h-6 w-6" />}
        {!open && <span className="glow-dot absolute right-1 top-1 h-3 w-3 rounded-full bg-emerald-400" />}
      </button>
      {open && (
        <div className="glass fixed bottom-40 right-4 z-40 flex h-[min(70dvh,560px)] w-[calc(100vw-2rem)] max-w-sm animate-fade-up flex-col !bg-[var(--panel)] lg:bottom-24 lg:right-6" role="dialog">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
            <span className="flex min-w-0 items-center gap-2"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"><Bot className="h-4 w-4" /></span>
              <span className="min-w-0"><span className="block truncate text-sm font-bold">{agent ?? (staff ? (bn ? "এআই ম্যানেজার" : "AI manager") : (bn ? "এআই সহকারী" : "AI assistant"))}</span>
                <span className="block text-[11px] text-slate-500">{live ? (bn ? "অনলাইন" : "Online") : (bn ? "বেসিক মোড — এআই সংযোগ দিলে পূর্ণ উত্তর" : "Basic mode — full answers once AI is connected")}</span></span></span>
            {canTrain && <Link href={`${base}/ty-ai`} className="btn-primary shrink-0 !px-3 !py-1.5 text-xs"><Sparkles className="h-3.5 w-3.5" />TY AI</Link>}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {!msgs.length && <div className="space-y-2">{prompts.map((p) => <button key={p} onClick={() => ask(p)} className="block w-full rounded-2xl border border-[var(--line)] px-3 py-2 text-left text-slate-700 hover:border-[var(--brand)]">{p}</button>)}</div>}
            {msgs.map((m, i) => <p key={i} className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 ${m.role === "user" ? "ml-auto bg-brand text-[var(--on-brand)]" : "bg-[var(--tint-2)]"}`}>{m.content}</p>)}
            {busy && <Loader2 className="h-4 w-4 animate-spin text-brand" />}
            <div ref={end} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2 border-t border-[var(--line)] p-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} className="field-input !py-2" placeholder={bn ? "জিজ্ঞেস করুন…" : "Ask anything…"} />
            <button disabled={busy} className="btn-primary !px-3.5 !py-2"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      )}
    </>
  );
}
