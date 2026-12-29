"use client";
import { Check, Copy, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Key = { id: string; name: string; key_prefix: string; last_used_at: string | null; use_count: number; revoked_at: string | null; created_at: string };

/** Connect any existing website/app: API keys (shown once), copy-paste embed form, HTML form and REST examples. */
export function Integrations({ tenantId, origin, bn, canManage }: { tenantId: string; origin: string; bn: boolean; canManage: boolean }) {
  const sb = supabaseBrowser();
  const [keys, setKeys] = useState<Key[]>([]); const [name, setName] = useState("Website"); const [fresh, setFresh] = useState(""); const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(""); const [err, setErr] = useState("");
  const load = useCallback(async () => { const { data } = await sb.from("tenant_api_keys").select("id,name,key_prefix,last_used_at,use_count,revoked_at,created_at").eq("tenant_id", tenantId).order("created_at", { ascending: false }); setKeys((data ?? []) as Key[]); }, [sb, tenantId]);
  useEffect(() => { load(); }, [load]);
  async function create() { setBusy(true); setErr(""); const { data, error } = await sb.rpc("create_api_key", { p_tenant: tenantId, p_name: name }); setBusy(false); if (error) setErr(error.message); else { setFresh(String(data)); load(); } }
  async function revoke(id: string) { if (!confirm(bn ? "এই কী বন্ধ করবেন?" : "Revoke this key?")) return; await sb.from("tenant_api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id); load(); }
  const K = fresh || "YOUR_API_KEY";
  const snippets = {
    embed: `<div id="cmt-lead-form"></div>\n<script src="${origin}/embed/leads.js" data-key="${K}" data-lang="${bn ? "bn" : "en"}" async></script>`,
    api: `curl -X POST ${origin}/api/py/public/leads \\\n  -H "Content-Type: application/json" -H "X-API-Key: ${K}" \\\n  -d '{"name":"Rahim Uddin","phone":"+8801711000000","country":"Saudi Arabia","service":"work","message":"Need work visa","source":"facebook"}'`,
    html: `<form id="lead" onsubmit="event.preventDefault();fetch('${origin}/api/py/public/leads',{method:'POST',headers:{'Content-Type':'application/json','X-API-Key':'${K}'},body:JSON.stringify(Object.fromEntries(new FormData(this)))}).then(()=>this.innerHTML='Thank you!')">\n  <input name="name" required placeholder="Name"> <input name="phone" required placeholder="Phone">\n  <input name="country" placeholder="Country"> <button>Send</button>\n</form>`,
  };
  const copy = async (k: string, v: string) => { await navigator.clipboard?.writeText(v).catch(() => null); setCopied(k); setTimeout(() => setCopied(""), 1500); };
  const Block = ({ id, title, sub }: { id: keyof typeof snippets; title: string; sub: string }) => (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{title}</h3><p className="mt-1 text-sm text-slate-500">{sub}</p></div>
        <button onClick={() => copy(id, snippets[id])} className="btn-ghost shrink-0 !py-2 text-xs">{copied === id ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}{bn ? "কপি" : "Copy"}</button></div>
      <pre className="mt-4 overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--chrome)] p-4 text-xs leading-relaxed text-[var(--code)]"><code>{snippets[id]}</code></pre>
    </section>
  );
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "ইন্টিগ্রেশন" : "Integrations"}</h1>
        <p className="mt-1 text-sm text-slate-500">{bn ? "আপনার আগের ওয়েবসাইট, ফেসবুক পেজ বা যেকোনো অ্যাপ থেকে লিড সরাসরি এই ড্যাশবোর্ডে আনুন" : "Bring leads from your existing website, Facebook page or any app straight into this dashboard"}</p></div>
      <section className="card neon-ring p-5">
        <h2 className="flex items-center gap-2 font-bold"><KeyRound className="h-5 w-5 text-brand" />{bn ? "এপিআই কী" : "API keys"}</h2>
        {canManage && <div className="mt-4 flex flex-col gap-2 sm:flex-row"><input value={name} onChange={(e) => setName(e.target.value)} className="field-input !py-2.5" placeholder={bn ? "কীর নাম (যেমন: পুরোনো ওয়েবসাইট)" : "Key name (e.g. old website)"} />
          <button onClick={create} disabled={busy} className="btn-primary shrink-0 !py-2.5">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{bn ? "নতুন কী" : "New key"}</button></div>}
        {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
        {fresh && <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm"><p className="font-semibold text-emerald-300">{bn ? "এই কী এখনই কপি করুন — আর দেখানো হবে না:" : "Copy this key now — it won't be shown again:"}</p>
          <div className="mt-2 flex items-center gap-2"><code className="min-w-0 flex-1 break-all font-mono">{fresh}</code><button onClick={() => copy("k", fresh)} className="btn-ghost !py-2 text-xs">{copied === "k" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}</button></div></div>}
        <ul className="mt-4 divide-y divide-[var(--line-soft)]">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0"><span className="block font-semibold">{k.name} <span className="font-mono text-xs text-slate-500">{k.key_prefix}…</span></span>
                <span className="text-xs text-slate-500">{k.revoked_at ? (bn ? "বন্ধ" : "Revoked") : `${k.use_count} ${bn ? "টি লিড এসেছে" : "leads received"}${k.last_used_at ? ` · ${new Date(k.last_used_at).toLocaleDateString(bn ? "bn-BD" : "en-GB")}` : ""}`}</span></span>
              {canManage && !k.revoked_at && <button onClick={() => revoke(k.id)} className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
            </li>))}
          {!keys.length && <li className="py-3 text-sm text-slate-500">{bn ? "এখনো কোনো কী নেই" : "No keys yet"}</li>}
        </ul>
      </section>
      <Block id="embed" title={bn ? "১. রেডিমেড ফর্ম বসান (সবচেয়ে সহজ)" : "1. Drop-in form (easiest)"} sub={bn ? "ওয়ার্ডপ্রেস, Wix বা যেকোনো ওয়েবসাইটে এই কোড পেস্ট করুন — সুন্দর একটি এনকোয়ারি ফর্ম আসবে।" : "Paste into WordPress, Wix or any site — a styled enquiry form appears."} />
      <Block id="html" title={bn ? "২. নিজের ফর্ম যুক্ত করুন" : "2. Connect your own form"} sub={bn ? "আগে থেকে বানানো ফর্ম থাকলে এভাবে আমাদের সাথে যুক্ত করুন।" : "Already have a form? Point it here."} />
      <Block id="api" title={bn ? "৩. এপিআই / Zapier / Make / ফেসবুক লিড অ্যাডস" : "3. API / Zapier / Make / Facebook Lead Ads"} sub={bn ? "যেকোনো সিস্টেম থেকে এই এন্ডপয়েন্টে লিড পাঠান। ফেসবুক লিড অ্যাডস Zapier/Make দিয়ে যুক্ত করুন।" : "Send leads from any system. Connect Facebook Lead Ads via Zapier/Make."} />
    </div>
  );
}
