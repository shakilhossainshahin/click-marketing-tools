"use client";
import { ArrowRight, ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { Alert, Field, inputCls } from "@/components/auth/AuthShell";
import { OtpStep } from "@/components/auth/OtpStep";
import type { AuthText } from "@/lib/authText";
import { apiPost, portalUrl } from "@/lib/links";
import { supabaseBrowser } from "@/lib/supabase/client";

type Ws = { slug: string; name: string; role: string; brand_primary: string; logo_url: string | null };

/** Email + password sign-in. On the marketing site it then sends you to your workspace (picker if several). */
export function LoginForm({ t, slug, base, footer, redirectTo }: { t: AuthText; slug?: string; base?: string; footer?: React.ReactNode; redirectTo?: string }) {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<Ws[] | null>(null);
  const [otpFor, setOtpFor] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null); setInfo(null); setBusy(true);
    const sb = supabaseBrowser();
    try {
      const { error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (err) {
        if (/confirm/i.test(err.message)) { await sb.auth.resend({ type: "signup", email: email.trim() }); setOtpFor(email.trim()); return; }
        setError(t.errors.invalid); return;
      }
      await afterLogin();
    } catch { setError(t.errors.generic); } finally { setBusy(false); }
  }

  async function afterLogin() {
    const sb = supabaseBrowser();
    const { data: { user }, } = await sb.auth.getUser();
    const pending = user?.user_metadata?.pending as { kind: string; slug: string; agency_name?: string; full_name?: string; phone?: string; locale?: string } | null | undefined;
    if (pending) {
      const { data: { session } } = await sb.auth.getSession();
      const token = session?.access_token ?? "";
      if (pending.kind === "agency") {
        const r = await apiPost<{ slug?: string }>("/agency/register", { agency_name: pending.agency_name, slug: pending.slug, full_name: pending.full_name, phone: pending.phone, country: "BD", locale: pending.locale ?? "bn" }, token);
        await sb.auth.updateUser({ data: { pending: null } });
        if (r.ok && r.data.slug) { window.location.href = portalUrl(r.data.slug, "/dashboard"); return; }
      } else if (pending.kind === "client") {
        const r = await apiPost("/portal/join", { slug: pending.slug, full_name: pending.full_name, phone: pending.phone }, token);
        await sb.auth.updateUser({ data: { pending: null } });
        if (r.ok) { window.location.href = portalUrl(pending.slug, "/dashboard"); return; }
      }
    }
    {
      if (redirectTo) { window.location.href = redirectTo; return; }
      const { data: adm } = await sb.rpc("is_platform_admin");
      if (adm) { window.location.href = "/admin"; return; } // the admin account belongs in the admin console, not a client portal
      if (slug) { window.location.href = `${base ?? ""}/dashboard`; return; }
      const { data } = await sb.rpc("my_workspaces");
      const list = (data ?? []) as Ws[];
      if (list.length === 1) { window.location.href = portalUrl(list[0].slug, "/dashboard"); return; }
      setWorkspaces(list);
    }
  }

  async function forgot() {
    if (!email) { setError(t.email); return; }
    await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + (base ?? "") });
    setInfo(t.resetSent);
  }

  if (otpFor) return <OtpStep email={otpFor} bn={t.signin === "লগইন"} onVerified={async () => { setOtpFor(null); await afterLogin(); }} />;
  if (workspaces) {
    return (
      <div className="space-y-3">
        <p className="font-semibold">{workspaces.length ? t.pickWorkspace : t.noWorkspace}</p>
        {workspaces.map((w) => (
          <a key={w.slug} href={portalUrl(w.slug, "/dashboard")} className="card card-hover flex items-center gap-4 p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl font-bold text-white" style={{ background: w.brand_primary }}>{w.name.slice(0, 2).toUpperCase()}</span>
            <span className="flex-1"><span className="block font-semibold">{w.name}</span><span className="text-xs text-slate-500">{w.slug} · {w.role.replace("tenant_", "")}</span></span>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </a>
        ))}
        {footer}
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <Alert>{error}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}
      <Field label={t.email}><input required type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
      <Field label={t.password}><input required type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
      <div className="text-right"><button type="button" onClick={forgot} className="text-sm font-semibold text-brand">{t.forgot}</button></div>
      <button disabled={busy} className="btn-primary w-full !py-3.5 text-base disabled:opacity-70">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{t.signingIn}</> : <>{t.signin}<ArrowRight className="h-4 w-4" /></>}
      </button>
      {footer}
    </form>
  );
}
