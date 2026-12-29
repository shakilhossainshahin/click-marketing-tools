"use client";
import { Check, Database, ImagePlus, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type T = { id: string; name: string; phone: string | null; email: string | null; logo_url: string | null; brand_primary: string; brand_secondary: string; locale_default: string };
const PRESETS = [["#ff7a1a", "#ffb347"], ["#2563eb", "#7c3aed"], ["#059669", "#0d9488"], ["#dc2626", "#ea580c"], ["#c026d3", "#7c3aed"], ["#06b6d4", "#22d3ee"]];

/** Agency profile + white-label branding. Logo goes to the public tenant-logos bucket under <tenant_id>/. */
export function SettingsForm({ tenant, bn, isOwner }: { tenant: T; bn: boolean; isOwner: boolean }) {
  const sb = supabaseBrowser(); const router = useRouter();
  const [f, setF] = useState({ name: tenant.name, phone: tenant.phone ?? "", email: tenant.email ?? "", brand_primary: tenant.brand_primary, brand_secondary: tenant.brand_secondary, locale_default: tenant.locale_default });
  const [logo, setLogo] = useState(tenant.logo_url); const [busy, setBusy] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy("save"); setErr(""); setMsg("");
    const { error } = await sb.from("tenants").update(f).eq("id", tenant.id);
    setBusy(""); if (error) setErr(error.message); else { setMsg(bn ? "সেভ হয়েছে" : "Saved"); router.refresh(); }
  }
  async function upload(file: File) {
    setBusy("logo"); setErr("");
    const path = `${tenant.id}/logo-${Date.now()}.${(file.name.split(".").pop() || "png").toLowerCase()}`;
    const up = await sb.storage.from("tenant-logos").upload(path, file, { upsert: true, contentType: file.type });
    if (up.error) { setErr(up.error.message); setBusy(""); return; }
    const url = sb.storage.from("tenant-logos").getPublicUrl(path).data.publicUrl;
    const { error } = await sb.from("tenants").update({ logo_url: url }).eq("id", tenant.id);
    setBusy(""); if (error) setErr(error.message); else { setLogo(url); router.refresh(); }
  }
  async function sample() {
    setBusy("sample"); setErr("");
    const { error } = await sb.rpc("seed_sample_data", { p_tenant: tenant.id });
    setBusy(""); if (error) setErr(error.message); else { setMsg(bn ? "নমুনা ডেটা যোগ হয়েছে — ড্যাশবোর্ড দেখুন" : "Sample data added — check the dashboard"); router.refresh(); }
  }
  const input = (k: keyof typeof f, label: string, type = "text") => (
    <label className="block"><span className="text-sm font-semibold text-slate-700">{label}</span>
      <input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="field-input mt-1.5" disabled={!isOwner} /></label>
  );
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "সেটিংস" : "Settings"}</h1><p className="mt-1 text-sm text-slate-500">{bn ? "এজেন্সির তথ্য ও ব্র্যান্ডিং — পোর্টালে সাথে সাথে দেখা যাবে" : "Agency details and branding — shows on your portal instantly"}</p></div>
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
      {msg && <p className="flex items-center gap-2 rounded-2xl bg-emerald-400/15 px-4 py-3 text-sm text-emerald-300"><Check className="h-4 w-4" />{msg}</p>}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <section className="card p-6">
          <h2 className="font-bold">{bn ? "লোগো" : "Logo"}</h2>
          <div className="mt-4 flex items-center gap-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo ? <img src={logo} alt="" className="h-24 w-24 rounded-3xl object-cover shadow-[0_0_30px_-6px_var(--brand)]" /> : <span className="flex h-24 w-24 items-center justify-center rounded-3xl bg-brand-soft text-3xl font-extrabold text-brand">{tenant.name.slice(0, 1)}</span>}
            {isOwner && <label className="btn-ghost cursor-pointer">{busy === "logo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}{bn ? "লোগো আপলোড" : "Upload logo"}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>}
          </div>
          <h2 className="mt-8 font-bold">{bn ? "ব্র্যান্ড রং" : "Brand colours"}</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {PRESETS.map(([a, b]) => (
              <button type="button" key={a} disabled={!isOwner} onClick={() => setF({ ...f, brand_primary: a, brand_secondary: b })} aria-label={a}
                className={`h-10 w-10 rounded-full transition hover:scale-110 ${f.brand_primary === a ? "ring-2 ring-white ring-offset-2 ring-offset-transparent" : ""}`} style={{ backgroundImage: `linear-gradient(135deg,${a},${b})`, boxShadow: `0 0 18px -4px ${a}` }} />
            ))}
            <label className="flex items-center gap-2 text-sm text-slate-500">{bn ? "নিজের রং" : "Custom"}<input type="color" value={f.brand_primary} disabled={!isOwner} onChange={(e) => setF({ ...f, brand_primary: e.target.value, brand_secondary: e.target.value })} className="h-10 w-10 cursor-pointer rounded-full border-0 bg-transparent" /></label>
          </div>
        </section>
        <form onSubmit={save} className="card grid gap-4 p-6 sm:grid-cols-2">
          <div className="sm:col-span-2">{input("name", bn ? "এজেন্সির নাম" : "Agency name")}</div>
          {input("phone", bn ? "ফোন" : "Phone", "tel")}
          {input("email", bn ? "ইমেইল" : "Email", "email")}
          <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "পোর্টালের ভাষা" : "Portal language"}</span>
            <select value={f.locale_default} disabled={!isOwner} onChange={(e) => setF({ ...f, locale_default: e.target.value })} className="field-input mt-1.5"><option value="bn" className="bg-[var(--option)]">বাংলা</option><option value="en" className="bg-[var(--option)]">English</option></select></label>
          {isOwner && <div className="flex items-end sm:col-span-2"><button disabled={busy === "save"} className="btn-primary w-full sm:w-auto">{busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{bn ? "সেভ করুন" : "Save changes"}</button></div>}
        </form>
      </div>
      {isOwner && (
        <section className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-bold">{bn ? "নমুনা ডেটা" : "Sample data"}</h2><p className="mt-1 text-sm text-slate-500">{bn ? "৩ ক্লায়েন্ট, ৩ ফাইল, পেমেন্ট, লিড, সাব-এজেন্ট — সব মডিউল কীভাবে একসাথে কাজ করে দেখুন" : "3 clients, 3 files, payments, leads and a sub-agent — see every module working together"}</p></div>
          <button onClick={sample} disabled={busy === "sample"} className="btn-ghost shrink-0">{busy === "sample" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}{bn ? "নমুনা ডেটা যোগ করুন" : "Load sample data"}</button>
        </section>
      )}
    </div>
  );
}
