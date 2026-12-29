"use client";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useState } from "react";
import { apiPost } from "@/lib/links";

/** Public contact / demo request -> Python API -> platform leads (admin sees it). */
export function ContactForm({ bn }: { bn: boolean }) {
  const [f, setF] = useState({ name: "", agency: "", phone: "+880", email: "", message: "", preferred_time: "" });
  const [busy, setBusy] = useState(false); const [ok, setOk] = useState(false); const [err, setErr] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await apiPost("/leads", { ...f, email: f.email || null, locale: bn ? "bn" : "en" });
    setBusy(false); if (r.ok) setOk(true); else setErr(bn ? "পাঠানো যায়নি, আবার চেষ্টা করুন।" : "Couldn't send — please try again.");
  }
  if (ok) return <div className="card p-10 text-center"><CheckCircle2 className="mx-auto h-12 w-12 text-emerald-300" /><p className="mt-4 text-xl font-bold">{bn ? "ধন্যবাদ! আমরা শীঘ্রই যোগাযোগ করব।" : "Thanks! We'll be in touch soon."}</p></div>;
  const inp = (k: keyof typeof f, label: string, type = "text", req = false) => (
    <label className="block"><span className="text-sm font-semibold text-slate-700">{label}</span><input required={req} type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="field-input mt-1.5" /></label>);
  return (
    <form onSubmit={send} className="card grid gap-4 p-6 sm:grid-cols-2 sm:p-8">
      {inp("name", bn ? "আপনার নাম" : "Your name", "text", true)}
      {inp("agency", bn ? "এজেন্সির নাম" : "Agency name")}
      {inp("phone", bn ? "ফোন" : "Phone", "tel", true)}
      {inp("email", bn ? "ইমেইল" : "Email", "email")}
      <div className="sm:col-span-2">{inp("preferred_time", bn ? "কখন কল করলে সুবিধা" : "Best time to call")}</div>
      <label className="block sm:col-span-2"><span className="text-sm font-semibold text-slate-700">{bn ? "বার্তা" : "Message"}</span>
        <textarea rows={4} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} className="field-input mt-1.5" /></label>
      {err && <p className="text-sm text-red-300 sm:col-span-2">{err}</p>}
      <button disabled={busy} className="btn-primary sm:col-span-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{bn ? "পাঠান" : "Send"}</button>
    </form>
  );
}
