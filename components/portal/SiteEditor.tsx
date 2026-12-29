"use client";
import { Check, ExternalLink, Eye, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Svc = { title_bn: string; title_en: string; body_bn: string; body_en: string; icon?: string };
type Stat = { value: string; label_bn: string; label_en: string };
type S = Record<string, unknown> & { tenant_id: string; published: boolean; services: Svc[]; stats: Stat[]; countries: string[]; testimonials: { name: string; text: string }[]; sections: Record<string, boolean> };
const ICONS = ["briefcase", "graduation-cap", "plane", "stamp", "globe", "handshake", "file-text", "users"];

/** No-code website builder: every field here becomes the agency's public site, with a live enquiry form into the CRM. */
export function SiteEditor({ site: init, siteUrl, previewUrl, bn }: { site: S; siteUrl: string; previewUrl: string; bn: boolean }) {
  const sb = supabaseBrowser(); const router = useRouter();
  const [s, setS] = useState<S>(init); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const set = (k: string, v: unknown) => setS((x) => ({ ...x, [k]: v }));
  async function save(publish?: boolean) {
    setBusy(true); setErr(""); setMsg("");
    const { tenant_id, created_at, updated_at, ...rest } = s as S & { created_at?: string; updated_at?: string }; void created_at; void updated_at;
    const payload = { ...rest, published: publish ?? s.published };
    const { error } = await sb.from("tenant_sites").update(payload).eq("tenant_id", tenant_id);
    setBusy(false); if (error) { setErr(error.message); return; }
    if (publish !== undefined) set("published", publish);
    setMsg(publish ? (bn ? "ওয়েবসাইট লাইভ!" : "Your website is live!") : (bn ? "সেভ হয়েছে" : "Saved")); router.refresh();
  }
  const text = (k: string, label: string, area = false) => (
    <label className="block"><span className="text-sm font-semibold text-slate-700">{label}</span>
      {area ? <textarea rows={3} className="field-input mt-1.5" value={String(s[k] ?? "")} onChange={(e) => set(k, e.target.value)} />
        : <input className="field-input mt-1.5" value={String(s[k] ?? "")} onChange={(e) => set(k, e.target.value)} />}</label>);
  const SECTIONS: [string, string, string][] = [["services", "সার্ভিস", "Services"], ["countries", "দেশের তালিকা", "Countries"], ["stats", "পরিসংখ্যান", "Stats"], ["about", "আমাদের কথা", "About"], ["testimonials", "রিভিউ", "Testimonials"]];
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "আপনার ওয়েবসাইট" : "Your website"}</h1>
          <p className="mt-1 text-sm text-slate-500">{s.published ? <a href={siteUrl} target="_blank" className="inline-flex items-center gap-1 text-brand">{siteUrl}<ExternalLink className="h-3.5 w-3.5" /></a> : (bn ? "এখনো প্রকাশিত হয়নি" : "Not published yet")}</p></div>
        <div className="flex flex-wrap gap-2">
          <a href={previewUrl} target="_blank" className="btn-ghost !py-2.5"><Eye className="h-4 w-4" />{bn ? "প্রিভিউ" : "Preview"}</a>
          <button onClick={() => save()} disabled={busy} className="btn-ghost !py-2.5">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{bn ? "সেভ" : "Save"}</button>
          <button onClick={() => save(!s.published)} disabled={busy} className={s.published ? "btn-ghost !py-2.5" : "btn-primary !py-2.5"}>{s.published ? (bn ? "অফলাইন করুন" : "Unpublish") : (bn ? "প্রকাশ করুন" : "Publish")}</button>
        </div>
      </div>
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
      {msg && <p className="flex items-center gap-2 rounded-2xl bg-emerald-400/15 px-4 py-3 text-sm text-emerald-300"><Check className="h-4 w-4" />{msg}</p>}
      <section className="card grid gap-4 p-6 md:grid-cols-2">
        <h2 className="font-bold md:col-span-2">{bn ? "হিরো সেকশন" : "Hero"}</h2>
        {text("headline_bn", "শিরোনাম (বাংলা)")}{text("headline_en", "Headline (English)")}
        {text("tagline_bn", "ট্যাগলাইন (বাংলা)")}{text("tagline_en", "Tagline (English)")}
      </section>
      <section className="card space-y-4 p-6">
        <div className="flex items-center justify-between"><h2 className="font-bold">{bn ? "সার্ভিস" : "Services"}</h2>
          <button onClick={() => set("services", [...s.services, { title_bn: "", title_en: "", body_bn: "", body_en: "", icon: "briefcase" }])} className="btn-ghost !py-2 text-xs"><Plus className="h-3.5 w-3.5" />{bn ? "যোগ" : "Add"}</button></div>
        {s.services.map((v, i) => (
          <div key={i} className="grid gap-3 rounded-2xl border border-[var(--line)] p-4 md:grid-cols-[1fr_1fr_auto]">
            <input className="field-input" placeholder="শিরোনাম" value={v.title_bn} onChange={(e) => set("services", s.services.map((x, j) => j === i ? { ...x, title_bn: e.target.value } : x))} />
            <input className="field-input" placeholder="Title" value={v.title_en} onChange={(e) => set("services", s.services.map((x, j) => j === i ? { ...x, title_en: e.target.value } : x))} />
            <div className="flex gap-2"><select className="field-input !w-auto" value={v.icon} onChange={(e) => set("services", s.services.map((x, j) => j === i ? { ...x, icon: e.target.value } : x))}>{ICONS.map((ic) => <option key={ic} className="bg-[var(--option)]">{ic}</option>)}</select>
              <button onClick={() => set("services", s.services.filter((_, j) => j !== i))} className="rounded-xl p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-300"><Trash2 className="h-4 w-4" /></button></div>
            <input className="field-input" placeholder="বিবরণ" value={v.body_bn} onChange={(e) => set("services", s.services.map((x, j) => j === i ? { ...x, body_bn: e.target.value } : x))} />
            <input className="field-input md:col-span-2" placeholder="Description" value={v.body_en} onChange={(e) => set("services", s.services.map((x, j) => j === i ? { ...x, body_en: e.target.value } : x))} />
          </div>
        ))}
      </section>
      <section className="card grid gap-4 p-6 md:grid-cols-2">
        <h2 className="font-bold md:col-span-2">{bn ? "আমাদের কথা ও দেশ" : "About & countries"}</h2>
        {text("about_bn", "আমাদের কথা (বাংলা)", true)}{text("about_en", "About (English)", true)}
        <label className="block md:col-span-2"><span className="text-sm font-semibold text-slate-700">{bn ? "দেশ (কমা দিয়ে)" : "Countries (comma separated)"}</span>
          <input className="field-input mt-1.5" value={s.countries.join(", ")} onChange={(e) => set("countries", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} /></label>
        <div className="grid gap-3 md:col-span-2 md:grid-cols-3">
          {s.stats.map((st, i) => (
            <div key={i} className="flex gap-2"><input className="field-input !w-24" value={st.value} onChange={(e) => set("stats", s.stats.map((x, j) => j === i ? { ...x, value: e.target.value } : x))} />
              <input className="field-input" value={bn ? st.label_bn : st.label_en} onChange={(e) => set("stats", s.stats.map((x, j) => j === i ? { ...x, [bn ? "label_bn" : "label_en"]: e.target.value } : x))} /></div>))}
        </div>
      </section>
      <section className="card grid gap-4 p-6 md:grid-cols-2">
        <h2 className="font-bold md:col-span-2">{bn ? "যোগাযোগ" : "Contact"}</h2>
        {text("phone", bn ? "ফোন" : "Phone")}{text("whatsapp", "WhatsApp")}{text("email", bn ? "ইমেইল" : "Email")}{text("facebook_url", "Facebook URL")}
        <div className="md:col-span-2">{text("address", bn ? "ঠিকানা" : "Address")}</div>
      </section>
      <section className="card p-6">
        <h2 className="font-bold">{bn ? "কোন সেকশন দেখাবে" : "Sections to show"}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {SECTIONS.map(([k, b, e]) => { const on = s.sections?.[k] !== false; return (
            <button key={k} onClick={() => set("sections", { ...s.sections, [k]: !on })} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${on ? "border-[var(--brand)] bg-brand-soft text-brand" : "border-[var(--line)] text-slate-500"}`}>{on ? "✓ " : ""}{bn ? b : e}</button>); })}
        </div>
      </section>
    </div>
  );
}
