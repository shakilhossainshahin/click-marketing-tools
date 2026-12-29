"use client";
import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { inputCls } from "@/components/auth/AuthShell";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Add a lead straight from the dashboard (RLS: staff of this agency only). */
export function QuickLead({ tenantId, bn }: { tenantId: string; bn: boolean }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [f, setF] = useState({ full_name: "", phone: "", interested_country: "" });
  const router = useRouter();
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabaseBrowser().from("crm_leads").insert({ tenant_id: tenantId, ...f, source: "dashboard" });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setF({ full_name: "", phone: "", interested_country: "" }); setOpen(false); router.refresh();
  }
  if (!open) return <button onClick={() => setOpen(true)} className="btn-primary !py-2.5"><Plus className="h-4 w-4" />{bn ? "নতুন লিড" : "New lead"}</button>;
  return (
    <form onSubmit={save} className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
      <input required placeholder={bn ? "নাম" : "Name"} className={inputCls} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
      <input placeholder={bn ? "ফোন" : "Phone"} inputMode="tel" className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
      <input placeholder={bn ? "আগ্রহী দেশ" : "Interested country"} className={inputCls} value={f.interested_country} onChange={(e) => setF({ ...f, interested_country: e.target.value })} />
      <div className="flex gap-2">
        <button disabled={busy} className="btn-primary flex-1 sm:flex-none">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : bn ? "সেভ" : "Save"}</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">✕</button>
      </div>
      {err && <p className="text-sm text-red-300 sm:col-span-4">{err}</p>}
    </form>
  );
}
