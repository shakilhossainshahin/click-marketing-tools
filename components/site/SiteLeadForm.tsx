"use client";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useState } from "react";
import { apiPost } from "@/lib/links";

/** Enquiry form on the agency's website -> Python /public/site-leads -> the agency's CRM (+ staff notification). */
export function SiteLeadForm({ slug, bn, countries }: { slug: string; bn: boolean; countries: string[] }) {
  const [f, setF] = useState({ name: "", phone: "+880", email: "", country: countries[0] ?? "", service: "work", message: "" });
  const [busy, setBusy] = useState(false); const [ok, setOk] = useState(false); const [err, setErr] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await apiPost("/public/site-leads", { ...f, email: f.email || null, slug });
    setBusy(false); if (r.ok) setOk(true); else setErr(bn ? "পাঠানো যায়নি, আবার চেষ্টা করুন।" : "Couldn't send — please try again.");
  }
  if (ok) return <div className="card p-10 text-center"><CheckCircle2 className="mx-auto h-12 w-12 text-emerald-300" /><p className="mt-4 text-xl font-bold">{bn ? "ধন্যবাদ! আমরা শীঘ্রই কল করব।" : "Thank you! We'll call you shortly."}</p></div>;
  const inp = "field-input mt-1.5";
  return (
    <form onSubmit={send} className="card grid gap-4 p-6 sm:grid-cols-2 sm:p-8">
      <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "আপনার নাম" : "Your name"}</span><input required className={inp} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "মোবাইল" : "Mobile"}</span><input required type="tel" className={inp} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "কোন দেশে যেতে চান" : "Destination"}</span>
        <select className={inp} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}>{countries.map((c) => <option key={c} className="bg-[var(--option)]">{c}</option>)}<option className="bg-[var(--option)]">{bn ? "অন্য দেশ" : "Other"}</option></select></label>
      <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "সার্ভিস" : "Service"}</span>
        <select className={inp} value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })}>
          {[["work", "ওয়ার্ক ভিসা", "Work visa"], ["student", "স্টুডেন্ট ভিসা", "Student visa"], ["visit", "ভিজিট ভিসা", "Visit visa"], ["ticketing", "এয়ার টিকেট", "Air ticket"]].map(([v, b, e]) => <option key={v} value={v} className="bg-[var(--option)]">{bn ? b : e}</option>)}</select></label>
      <label className="block sm:col-span-2"><span className="text-sm font-semibold text-slate-700">{bn ? "বার্তা (ঐচ্ছিক)" : "Message (optional)"}</span><textarea rows={3} className={inp} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
      {err && <p className="text-sm text-red-300 sm:col-span-2">{err}</p>}
      <button disabled={busy} className="btn-primary sm:col-span-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{bn ? "ফ্রি পরামর্শ নিন" : "Get free advice"}</button>
    </form>
  );
}
