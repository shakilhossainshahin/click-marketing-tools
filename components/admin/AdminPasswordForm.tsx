"use client";
import { Check, KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";

/** Change the admin console password. */
export function AdminPasswordForm({ email }: { email: string | null }) {
  const [p, setP] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const save = async () => {
    setBusy(true); setMsg(null);
    const r = await fetch("/admin/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: p }) });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setBusy(false); setMsg(j.ok ? { ok: true, t: "Admin password changed." } : { ok: false, t: j.error ?? "Failed" }); if (j.ok) setP("");
  };
  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-bold"><KeyRound className="h-4 w-4 text-brand" />Admin account</h2>
      <p className="mt-1 text-sm text-slate-500">Signed in as <b>{email}</b>. This login is only for the admin console — agency and client accounts can&apos;t sign in here.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input type="password" autoComplete="new-password" minLength={8} value={p} onChange={(e) => setP(e.target.value)} placeholder="New admin password (8+ characters)" className="field-input !w-72 !py-2 text-sm" />
        <button type="button" disabled={busy || p.length < 8} onClick={save} className="btn btn-primary !py-2 text-sm">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Change password</button>
      </div>
      {msg && <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-600" : "text-amber-700"}`}>{msg.t}</p>}
    </section>
  );
}
