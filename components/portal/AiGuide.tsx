"use client";
import { Bot, Loader2, Send, X } from "lucide-react";
import { useState } from "react";
import { apiPost } from "@/lib/links";
import { supabaseBrowser } from "@/lib/supabase/client";

type M = { role: "user" | "assistant"; content: string };
/** AI Guide drawer. Works as soon as OPENAI_API_KEY is set on the server; until then it says so. */
export function AiGuide({ tenantId, bn }: { tenantId: string; bn: boolean }) {
  const [open, setOpen] = useState(false); const [msgs, setMsgs] = useState<M[]>([]); const [q, setQ] = useState(""); const [busy, setBusy] = useState(false);
  const [off, setOff] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault(); if (!q.trim()) return;
    const next = [...msgs, { role: "user" as const, content: q.trim() }]; setMsgs(next); setQ(""); setBusy(true);
    const { data: { session } } = await supabaseBrowser().auth.getSession();
    const r = await apiPost<{ connected: boolean; reply: string | null }>("/ai/chat", { tenant_id: tenantId, messages: next, locale: bn ? "bn" : "en" }, session?.access_token);
    setBusy(false);
    if (r.ok && r.data.connected === false) { setOff(true); return; }
    setMsgs([...next, { role: "assistant", content: r.ok && r.data.reply ? r.data.reply : (bn ? "দুঃখিত, এখন উত্তর দিতে পারছি না।" : "Sorry, I can't answer right now.") }]);
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-500 hover:bg-[var(--tint-2)]" aria-label="AI Guide"><Bot className="h-5 w-5" /></button>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="glass relative flex h-full w-full max-w-md animate-fade-up flex-col !rounded-none !bg-[var(--panel)] sm:my-3 sm:mr-3 sm:h-auto sm:max-h-[calc(100dvh-1.5rem)] sm:!rounded-3xl">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
              <span className="flex items-center gap-2 font-bold"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand"><Bot className="h-4 w-4" /></span>{bn ? "এআই গাইড" : "AI Guide"}</span>
              <button onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-[var(--tint-2)]"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5 text-sm">
              {!msgs.length && <p className="text-slate-500">{bn ? "জিজ্ঞেস করুন: \"এই সপ্তাহে কোন ফাইল আটকে আছে?\" বা \"রহিম ভাইকে পেমেন্ট রিমাইন্ডার লিখে দাও\"" : "Ask: \"Which files are stuck this week?\" or \"Write a payment reminder for Rahim\""}</p>}
              {msgs.map((m, i) => <p key={i} className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 ${m.role === "user" ? "ml-auto bg-brand text-[var(--on-brand)]" : "bg-[var(--tint-2)]"}`}>{m.content}</p>)}
              {busy && <Loader2 className="h-4 w-4 animate-spin text-brand" />}
              {off && <p className="rounded-2xl bg-brand-soft p-4 text-brand">{bn ? "এআই গাইড এখনো চালু হয়নি — Click Marketing Tools টিম এআই সংযোগ দিলেই এখানে কাজ শুরু করবে।" : "The AI Guide isn't switched on yet — it starts working here as soon as the Click Marketing Tools team connects AI."}</p>}
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-[var(--line)] p-4"><input value={q} onChange={(e) => setQ(e.target.value)} className="field-input !py-2.5" placeholder={bn ? "লিখুন…" : "Type…"} />
              <button disabled={busy} className="btn-primary !px-4 !py-2.5"><Send className="h-4 w-4" /></button></form>
          </div>
        </div>
      )}
    </>
  );
}
