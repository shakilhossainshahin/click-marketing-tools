"use client";
import { Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Fields = Record<string, string>;
/** Edit own profile; clients also edit their passport details (RLS: own row only). */
export function ProfileForm({ userId, clientId, initial, bn, email }: { userId: string; clientId: string | null; initial: Fields; bn: boolean; email: string }) {
  const sb = supabaseBrowser(); const router = useRouter();
  const [f, setF] = useState<Fields>(initial); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const [pw, setPw] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(""); setMsg("");
    const r1 = await sb.from("profiles").update({ full_name: f.full_name, phone: f.phone, locale: f.locale }).eq("user_id", userId);
    let r2: { error: { message: string } | null } = { error: null };
    if (clientId) r2 = await sb.from("clients").update({ full_name: f.full_name, phone: f.phone, passport_no: f.passport_no || null, passport_expiry: f.passport_expiry || null,
      date_of_birth: f.date_of_birth || null, address: f.address || null }).eq("id", clientId);
    if (pw) { const r3 = await sb.auth.updateUser({ password: pw }); if (r3.error) { setErr(r3.error.message); setBusy(false); return; } setPw(""); }
    setBusy(false);
    if (r1.error || r2.error) setErr((r1.error ?? r2.error)!.message); else { setMsg(bn ? "সেভ হয়েছে" : "Saved"); router.refresh(); }
  }
  const field = (k: string, label: string, type = "text", wide = false) => (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}><span className="text-sm font-semibold text-slate-700">{label}</span>
      {type === "textarea" ? <textarea rows={2} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="field-input mt-1.5" />
        : <input type={type} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="field-input mt-1.5" />}</label>
  );
  return (
    <form onSubmit={save} className="space-y-5">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "আমার প্রোফাইল" : "My profile"}</h1><p className="mt-1 text-sm text-slate-500">{email}</p></div>
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
      {msg && <p className="flex items-center gap-2 rounded-2xl bg-emerald-400/15 px-4 py-3 text-sm text-emerald-300"><Check className="h-4 w-4" />{msg}</p>}
      <section className="card grid gap-4 p-6 sm:grid-cols-2">
        {field("full_name", bn ? "নাম" : "Name")}
        {field("phone", bn ? "ফোন" : "Phone", "tel")}
        {clientId && <>{field("passport_no", bn ? "পাসপোর্ট নং" : "Passport no.")}{field("passport_expiry", bn ? "পাসপোর্টের মেয়াদ" : "Passport expiry", "date")}
          {field("date_of_birth", bn ? "জন্ম তারিখ" : "Date of birth", "date")}{field("address", bn ? "ঠিকানা" : "Address", "textarea", true)}</>}
        <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "ভাষা" : "Language"}</span>
          <select value={f.locale ?? "bn"} onChange={(e) => setF({ ...f, locale: e.target.value })} className="field-input mt-1.5"><option value="bn" className="bg-[var(--option)]">বাংলা</option><option value="en" className="bg-[var(--option)]">English</option></select></label>
        <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "নতুন পাসওয়ার্ড (ঐচ্ছিক)" : "New password (optional)"}</span>
          <input type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} className="field-input mt-1.5" autoComplete="new-password" /></label>
      </section>
      <button disabled={busy} className="btn-primary">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{bn ? "সেভ করুন" : "Save"}</button>
    </form>
  );
}
