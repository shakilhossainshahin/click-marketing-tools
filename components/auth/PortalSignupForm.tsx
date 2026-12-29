"use client";
import { ArrowRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { Alert, Field, inputCls } from "@/components/auth/AuthShell";
import { OtpStep } from "@/components/auth/OtpStep";
import type { AuthText } from "@/lib/authText";
import { apiPost } from "@/lib/links";
import { supabaseBrowser } from "@/lib/supabase/client";

/** A client of the agency creates an account on the agency's portal. */
export function PortalSignupForm({ t, slug, base, locale, redirectTo }: { t: AuthText; slug: string; base: string; locale: string; redirectTo?: string }) {
  const [f, setF] = useState({ name: "", phone: "+880", email: "", password: "" });
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [otpFor, setOtpFor] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (f.password.length < 8) return setError(t.errors.short);
    setBusy(true);
    const sb = supabaseBrowser();
    try {
      let { data, error: err } = await sb.auth.signUp({ email: f.email.trim(), password: f.password, options: { emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { full_name: f.name.trim(), phone: f.phone.trim(), locale, ...(redirectTo ? {} : { pending: { kind: "client", slug, full_name: f.name.trim(), phone: f.phone.trim() } }) } } });
      if (err && /registered|exists/i.test(err.message)) {
        const r = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
        if (r.error) { setError(t.errors.exists); return; }
        data = { user: r.data.user, session: r.data.session }; err = null;
      }
      if (err) { setError(err.message); return; }
      if (!data.session) { setOtpFor(f.email.trim()); return; } // email verification required
      await finish(data.session.access_token);
    } catch { setError(t.errors.generic); } finally { setBusy(false); }
  }
  async function finish(token: string) {
    await supabaseBrowser().auth.updateUser({ data: { pending: null } });
    if (redirectTo) { window.location.href = redirectTo; return; }
    const res = await apiPost("/portal/join", { slug, full_name: f.name, phone: f.phone }, token);
    if (!res.ok) { setError(t.errors.generic); setOtpFor(null); return; }
    window.location.href = `${base}/dashboard`;
  }
  if (otpFor) return <OtpStep email={otpFor} bn={locale === "bn"} onVerified={finish} />;
  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <Alert>{error}</Alert>}
      <Field label={t.fullName}><input required className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" /></Field>
      <Field label={t.phone}><input className={inputCls} value={f.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" autoComplete="tel" /></Field>
      <Field label={t.email}><input required type="email" className={inputCls} value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" /></Field>
      <Field label={t.password} hint={t.passwordHint}><input required type="password" minLength={8} className={inputCls} value={f.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" /></Field>
      <button disabled={busy} className="btn-primary w-full !py-3.5 text-base disabled:opacity-70">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{t.creating}</> : <>{t.portalSignup}<ArrowRight className="h-4 w-4" /></>}
      </button>
    </form>
  );
}
