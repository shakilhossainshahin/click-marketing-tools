"use client";
import { ArrowRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { Alert, Field, inputCls } from "@/components/auth/AuthShell";

/** Admin-only sign-in: the server refuses any email that isn't the admin account before a session is created. */
export function AdminLoginForm() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    const r = await fetch("/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password }) }).catch(() => null);
    const j = (await r?.json().catch(() => ({}))) as { ok?: boolean; error?: string } | undefined;
    if (r?.ok && j?.ok) { window.location.href = "/admin"; return; }
    setBusy(false); setError(j?.error ?? "Couldn't sign in. Try again.");
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <Alert>{error}</Alert>}
      <Field label="Admin email"><input required type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></Field>
      <Field label="Admin password"><input required minLength={8} type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
      <button disabled={busy} className="btn-primary w-full !py-3.5 text-base disabled:opacity-70">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" />Signing in…</> : <>Sign in to admin<ArrowRight className="h-4 w-4" /></>}
      </button>
    </form>
  );
}
