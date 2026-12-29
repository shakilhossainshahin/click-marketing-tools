"use client";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Alert, Field, inputCls } from "@/components/auth/AuthShell";
import { OtpStep } from "@/components/auth/OtpStep";
import type { AuthText } from "@/lib/authText";
import { apiPost, portalUrl } from "@/lib/links";
import { ROOT_DOMAIN } from "@/lib/supabase/config";
import { supabaseBrowser } from "@/lib/supabase/client";

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-").slice(0, 30);

function strength(p: string) {
  let s = 0;
  if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(3, Math.ceil(s / 1.7));
}

export function RegisterForm({ locale, t }: { locale: string; t: AuthText }) {
  const [f, setF] = useState({ agency: "", slug: "", name: "", phone: "+880", email: "", password: "", agree: false });
  const [slugEdited, setSlugEdited] = useState(false);
  const [check, setCheck] = useState<{ state: "idle" | "checking" | "ok" | "bad"; msg?: string; suggestions?: string[] }>({ state: "idle" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpFor, setOtpFor] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => { if (!slugEdited) set("slug", slugify(f.agency)); }, [f.agency, slugEdited]);
  useEffect(() => {
    if (f.slug.length < 3) { setCheck({ state: "idle" }); return; }
    setCheck({ state: "checking" });
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/py/slugs/check?slug=${encodeURIComponent(f.slug)}`).then((x) => x.json());
        if (r.available) setCheck({ state: "ok" });
        else setCheck({ state: "bad", msg: (t as Record<string, unknown>)[r.error] as string ?? t.taken, suggestions: r.suggestions });
      } catch { setCheck({ state: "idle" }); }
    }, 350);
    return () => clearTimeout(id);
  }, [f.slug, t]);

  const pw = useMemo(() => strength(f.password), [f.password]);
  const pwLabel = [t.weak, t.weak, t.ok, t.strong][pw];
  const pwColor = ["bg-red-500", "bg-red-500", "bg-amber-500", "bg-emerald-500"][pw];

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (check.state !== "ok") return setError(t.errors.slug);
    if (f.password.length < 8) return setError(t.errors.short);
    if (!f.agree) return setError(t.errors.agree);
    setBusy(true);
    const sb = supabaseBrowser();
    try {
      let { data, error: err } = await sb.auth.signUp({ email: f.email.trim(), password: f.password, options: { emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { full_name: f.name.trim(), phone: f.phone.trim(), locale, pending: { kind: "agency", agency_name: f.agency.trim(), slug: f.slug, full_name: f.name.trim(), phone: f.phone.trim(), locale } } } });
      if (err && /registered|exists/i.test(err.message)) {
        // Existing account: sign in with the same password and continue registering the agency.
        const r = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
        if (r.error) { setError(t.errors.exists); return; }
        data = { user: r.data.user, session: r.data.session };
        err = null;
      }
      if (err) { setError(err.message); return; }
      if (!data.session) { setOtpFor(f.email.trim()); return; } // email verification required
      await finish(data.session.access_token);
    } catch { setError(t.errors.generic); } finally { setBusy(false); }
  }

  async function finish(token: string) {
    setError(null);
    try {
      const res = await apiPost<{ slug?: string; detail?: { suggestions?: string[] } | string }>("/agency/register",
        { agency_name: f.agency, slug: f.slug, full_name: f.name, phone: f.phone, country: "BD", locale }, token);
      if (res.status === 409) {
        const d = res.data.detail as { suggestions?: string[] };
        setCheck({ state: "bad", msg: t.taken, suggestions: d?.suggestions }); setError(t.errors.slug); setOtpFor(null); return;
      }
      if (!res.ok || !res.data.slug) { setError(t.errors.generic); setOtpFor(null); return; }
      await supabaseBrowser().auth.updateUser({ data: { pending: null } });
      window.location.href = portalUrl(res.data.slug, "/dashboard");
    } catch { setError(t.errors.generic); }
  }

  if (otpFor) return <OtpStep email={otpFor} bn={locale === "bn"} onVerified={finish} />;
  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <Alert>{error}</Alert>}
      <Field label={t.agencyName}><input required className={inputCls} value={f.agency} onChange={(e) => set("agency", e.target.value)} placeholder="Dhaka Visa Centre" autoComplete="organization" /></Field>
      <Field label={t.portalAddress} error={check.state === "bad" ? check.msg : null}
        hint={check.state === "ok" ? <span className="flex items-center gap-1 font-semibold text-emerald-300"><Check className="h-3.5 w-3.5" />{t.available}</span> : t.format}>
        <div className={`flex items-center overflow-hidden rounded-xl border bg-[var(--tint)] transition focus-within:ring-4 focus-within:ring-[color-mix(in_oklab,var(--brand)_15%,transparent)] ${check.state === "bad" ? "border-red-400/60" : check.state === "ok" ? "border-emerald-400/60" : "border-slate-200 focus-within:border-[var(--brand)]"}`}>
          <input required className="min-w-0 flex-1 bg-transparent px-4 py-3 text-[15px] outline-none" value={f.slug}
            onChange={(e) => { setSlugEdited(true); set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); }} placeholder="dhaka-visa" />
          <span className="hidden shrink-0 bg-slate-50 px-3 py-3 text-sm text-slate-500 sm:block">.{ROOT_DOMAIN}</span>
          <span className="px-3">{check.state === "checking" ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : check.state === "ok" ? <Check className="h-4 w-4 text-emerald-400" /> : check.state === "bad" ? <X className="h-4 w-4 text-red-500" /> : null}</span>
        </div>
      </Field>
      {check.state === "bad" && !!check.suggestions?.length && (
        <div className="-mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">{t.tryThese}
          {check.suggestions.map((s) => <button type="button" key={s} onClick={() => { setSlugEdited(true); set("slug", s); }} className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand hover:opacity-80">{s}</button>)}
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t.fullName}><input required className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" /></Field>
        <Field label={t.phone}><input required className={inputCls} value={f.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" autoComplete="tel" /></Field>
      </div>
      <Field label={t.email}><input required type="email" className={inputCls} value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" /></Field>
      <Field label={t.password} hint={t.passwordHint}>
        <input required type="password" minLength={8} className={inputCls} value={f.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
        {f.password && (
          <div className="mt-2 flex items-center gap-3">
            <div className="flex flex-1 gap-1">{[1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= pw ? pwColor : "bg-slate-200"}`} />)}</div>
            <span className="text-xs font-medium text-slate-500">{pwLabel}</span>
          </div>
        )}
      </Field>
      <label className="flex items-start gap-3 text-sm text-slate-600">
        <input type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-[var(--brand)]" checked={f.agree} onChange={(e) => set("agree", e.target.checked)} />{t.agree}
      </label>
      <button disabled={busy} className="btn-primary w-full !py-3.5 text-base disabled:opacity-70">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{t.creating}</> : <>{t.create}<ArrowRight className="h-4 w-4" /></>}
      </button>
      <p className="text-center text-sm text-slate-600">{t.haveAccount} <Link href={`/${locale}/login`} className="font-semibold text-brand">{t.loginLink}</Link></p>
    </form>
  );
}
