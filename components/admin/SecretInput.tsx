"use client";
import { Check, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Paste a server key; it's stored privately and the platform picks it up within a minute. */
export function SecretInput({ name, isSet, source }: { name: string; isSet: boolean; source: "vercel" | "app" | null }) {
  const router = useRouter();
  const [v, setV] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const save = async (value: string) => {
    setBusy(true); setMsg("");
    const r = await fetch("/admin/secrets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values: { [name]: value } }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (r.ok) { setV(""); setMsg(value ? "Saved" : "Cleared"); router.refresh(); } else setMsg(j.error ?? "Failed");
  };
  if (source === "vercel") return <span className="text-[11px] text-slate-500">set in Vercel</span>;
  return (
    <span className="mt-1 flex w-full items-center gap-1.5">
      <input type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} placeholder={isSet ? "Saved — paste to replace" : "Paste value"} className="field-input min-w-0 flex-1 !py-1.5 font-mono text-xs" />
      <button type="button" disabled={busy || !v.trim()} onClick={() => save(v)} className="btn btn-primary shrink-0 !px-3 !py-1.5 text-xs">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}Save</button>
      {isSet && <button type="button" disabled={busy} onClick={() => save("")} className="btn btn-ghost shrink-0 !px-2 !py-1.5 text-xs" aria-label={`Clear ${name}`}><Trash2 className="h-3.5 w-3.5" /></button>}
      {msg && <span className="shrink-0 text-[11px] text-slate-500">{msg}</span>}
    </span>
  );
}
