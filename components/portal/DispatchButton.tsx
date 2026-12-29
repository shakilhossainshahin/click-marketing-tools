"use client";
import { Loader2, PhoneOutgoing } from "lucide-react";
import { useState } from "react";
import { apiPost } from "@/lib/links";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Sends queued calls to the voice provider through the Python API (which says if none is connected yet). */
export function DispatchButton({ tenantId, bn }: { tenantId: string; bn: boolean }) {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  return (
    <div className="flex flex-col items-start gap-2">
      <button disabled={busy} onClick={async () => {
        setBusy(true); setMsg("");
        const { data: { session } } = await supabaseBrowser().auth.getSession();
        const r = await apiPost<{ status: string; sent?: number; queued?: number }>("/calls/dispatch", { tenant_id: tenantId }, session?.access_token);
        setBusy(false);
        setMsg(!r.ok ? (bn ? "শুরু করা যায়নি" : "Couldn't start")
          : r.data.status === "not_connected" ? (bn ? `${r.data.queued ?? 0}টি কল সারিতে আছে — ভয়েস প্রোভাইডার যুক্ত হলে ডায়াল শুরু হবে।` : `${r.data.queued ?? 0} calls queued — dialing starts once a voice provider is connected.`)
          : (bn ? `${r.data.sent}টি কল শুরু হয়েছে` : `${r.data.sent} calls started`));
      }} className="btn-primary">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneOutgoing className="h-4 w-4" />}{bn ? "সারির কল শুরু করুন" : "Start queued calls"}</button>
      {msg && <p className="text-sm text-slate-600">{msg}</p>}
    </div>
  );
}
