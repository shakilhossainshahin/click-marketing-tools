"use client";
import { CheckCircle2, Clock, Loader2, Paperclip, Upload, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Doc = { id: string; doc_type: string; status: string; file_path: string | null; note: string | null; expires_at: string | null };
const LABEL: Record<string, [string, string]> = { passport: ["পাসপোর্ট", "Passport"], photo: ["ছবি", "Photo"], nid: ["এনআইডি", "NID"], medical: ["মেডিকেল", "Medical"],
  police_clearance: ["পুলিশ ক্লিয়ারেন্স", "Police clearance"], offer_letter: ["অফার লেটার", "Offer letter"], visa_copy: ["ভিসা কপি", "Visa copy"], ticket: ["টিকেট", "Ticket"], other: ["অন্যান্য", "Other"] };
const STATUS: Record<string, [string, string, string]> = { requested: ["চাওয়া হয়েছে", "Requested", "bg-brand-soft text-brand"], uploaded: ["যাচাই হচ্ছে", "Under review", "bg-sky-400/15 text-sky-300"],
  verified: ["যাচাইকৃত", "Verified", "bg-emerald-400/15 text-emerald-300"], rejected: ["আবার দিন", "Re-upload", "bg-red-500/10 text-red-300"] };

/** Client uploads requested documents straight to the agency (private bucket, own folder). */
export function ClientDocs({ docs, tenantId, clientId, bn }: { docs: Doc[]; tenantId: string; clientId: string; bn: boolean }) {
  const sb = supabaseBrowser(); const router = useRouter();
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [newType, setNewType] = useState("passport");
  async function upload(file: File, doc?: Doc) {
    setBusy(doc?.id ?? "new"); setErr("");
    const path = `${tenantId}/${clientId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
    const up = await sb.storage.from("tenant-documents").upload(path, file);
    if (up.error) { setErr(up.error.message); setBusy(""); return; }
    const res = doc
      ? await sb.from("client_documents").update({ file_path: path, status: "uploaded" }).eq("id", doc.id)
      : await sb.from("client_documents").insert({ tenant_id: tenantId, client_id: clientId, doc_type: newType, file_path: path, status: "uploaded" });
    setBusy(""); if (res.error) setErr(res.error.message); else router.refresh();
  }
  async function open(path: string) { const { data } = await sb.storage.from("tenant-documents").createSignedUrl(path, 300); if (data?.signedUrl) window.open(data.signedUrl, "_blank"); }
  const icon = (s: string) => s === "verified" ? <CheckCircle2 className="h-5 w-5 text-emerald-300" /> : s === "rejected" ? <XCircle className="h-5 w-5 text-red-300" /> : <Clock className="h-5 w-5 text-brand" />;
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "আমার ডকুমেন্ট" : "My documents"}</h1><p className="mt-1 text-sm text-slate-500">{bn ? "এজেন্সি যা চেয়েছে তা এখান থেকে আপলোড করুন" : "Upload what your agency asked for"}</p></div>
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {docs.map((d) => { const st = STATUS[d.status] ?? STATUS.requested; return (
          <div key={d.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">{icon(d.status)}<div><p className="font-semibold">{bn ? LABEL[d.doc_type]?.[0] ?? d.doc_type : LABEL[d.doc_type]?.[1] ?? d.doc_type}</p>{d.note && <p className="text-xs text-slate-500">{d.note}</p>}</div></div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st[2]}`}>{bn ? st[0] : st[1]}</span>
            </div>
            <div className="mt-4 flex gap-2">
              {d.file_path && <button onClick={() => open(d.file_path!)} className="btn-ghost !py-2 text-xs"><Paperclip className="h-3.5 w-3.5" />{bn ? "দেখুন" : "View"}</button>}
              {["requested", "rejected", "uploaded"].includes(d.status) && (
                <label className="btn-primary flex-1 cursor-pointer !py-2 text-xs">{busy === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}{d.file_path ? (bn ? "আবার আপলোড" : "Replace") : (bn ? "আপলোড" : "Upload")}
                  <input type="file" hidden accept="application/pdf,image/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], d)} /></label>
              )}
            </div>
          </div>); })}
      </div>
      <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
        <p className="flex-1 font-semibold">{bn ? "নতুন ডকুমেন্ট পাঠান" : "Send another document"}</p>
        <select value={newType} onChange={(e) => setNewType(e.target.value)} className="field-input !w-auto !py-2.5">{Object.entries(LABEL).map(([k, v]) => <option key={k} value={k} className="bg-[var(--option)]">{bn ? v[0] : v[1]}</option>)}</select>
        <label className="btn-primary cursor-pointer !py-2.5">{busy === "new" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{bn ? "আপলোড" : "Upload"}
          <input type="file" hidden accept="application/pdf,image/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
      </div>
    </div>
  );
}
