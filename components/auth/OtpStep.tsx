"use client";
import { Loader2, MailCheck, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Email verification: Supabase emails a 6-digit code at sign-up; the account only becomes active
 * (and gets a session) once that code is entered here. Calls onVerified(accessToken).
 */
export function OtpStep({ email, bn, onVerified }: { email: string; bn: boolean; onVerified: (token: string) => void | Promise<void> }) {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [info, setInfo] = useState("");
  const [cool, setCool] = useState(45);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  useEffect(() => { if (cool <= 0) return; const t = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(t); }, [cool]);

  async function verify(code: string) {
    setBusy(true); setErr("");
    const { data, error } = await supabaseBrowser().auth.verifyOtp({ email, token: code, type: "signup" });
    if (error || !data.session) {
      // an account created before verification was switched on can also confirm via "email" OTP
      const r = await supabaseBrowser().auth.verifyOtp({ email, token: code, type: "email" });
      if (r.error || !r.data.session) { setErr(bn ? "কোডটি সঠিক নয় বা মেয়াদ শেষ। আবার চেষ্টা করুন।" : "That code is wrong or expired. Try again."); setBusy(false); setDigits(["", "", "", "", "", ""]); refs.current[0]?.focus(); return; }
      await onVerified(r.data.session.access_token); return;
    }
    await onVerified(data.session.access_token);
  }
  function set(i: number, val: string) {
    const clean = val.replace(/\D/g, "");
    if (clean.length > 1) { // pasted the whole code
      const arr = clean.slice(0, 6).split(""); const next = [...digits]; arr.forEach((d, k) => { if (i + k < 6) next[i + k] = d; });
      setDigits(next); if (next.every(Boolean)) verify(next.join("")); else refs.current[Math.min(5, i + arr.length)]?.focus(); return;
    }
    const next = [...digits]; next[i] = clean; setDigits(next);
    if (clean && i < 5) refs.current[i + 1]?.focus();
    if (next.every(Boolean)) verify(next.join(""));
  }
  async function resend() {
    setErr(""); setInfo("");
    const { error } = await supabaseBrowser().auth.resend({ type: "signup", email, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    if (error) setErr(error.message); else { setInfo(bn ? "নতুন কোড পাঠানো হয়েছে।" : "We sent a new code."); setCool(60); }
  }
  return (
    <div className="space-y-6 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-soft text-brand shadow-[0_0_30px_-6px_var(--brand)]"><MailCheck className="h-8 w-8" /></span>
      <div>
        <h2 className="text-xl font-extrabold">{bn ? "ইমেইল যাচাই করুন" : "Verify your email"}</h2>
        <p className="mt-2 text-sm text-slate-600">{bn ? <><b className="text-ink">{email}</b>-এ ইমেইল পাঠানো হয়েছে। ৬ সংখ্যার কোড বসান অথবা ইমেইলের লিংকে ক্লিক করুন — অ্যাকাউন্ট চালু হয়ে যাবে।</> : <>We emailed <b className="text-ink">{email}</b>. Enter the 6-digit code, or tap the link in the email, to activate your account.</>}</p>
      </div>
      <div className="flex justify-center gap-2 sm:gap-3" dir="ltr">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { refs.current[i] = el; }} value={d} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} maxLength={6} disabled={busy}
            onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => { if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus(); }}
            className="field-input h-14 !w-12 !px-0 text-center text-2xl font-extrabold sm:h-16 sm:!w-14" aria-label={`digit ${i + 1}`} />
        ))}
      </div>
      {busy && <p className="flex items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{bn ? "যাচাই হচ্ছে…" : "Verifying…"}</p>}
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
      {info && <p className="rounded-2xl bg-emerald-400/15 px-4 py-3 text-sm text-emerald-300">{info}</p>}
      <button type="button" onClick={resend} disabled={cool > 0} className="btn-ghost mx-auto !py-2.5 text-sm disabled:opacity-50">
        <RotateCw className="h-4 w-4" />{cool > 0 ? (bn ? `আবার পাঠান (${cool}s)` : `Resend code (${cool}s)`) : (bn ? "আবার কোড পাঠান" : "Resend code")}
      </button>
      <p className="text-xs text-slate-500">{bn ? "ইমেইল না পেলে স্প্যাম/প্রোমোশনস ফোল্ডার দেখুন।" : "Can't find it? Check spam or promotions."}</p>
    </div>
  );
}
