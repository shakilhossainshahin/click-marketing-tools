"use client";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Line = { from_number: string | null; phone_number_id: string | null; status: string };

/** Platform admin connects (or disconnects) an agency's own number: a Vonage SIP number imported into ElevenLabs. */
export function VoiceLineEditor({ tenantId, line }: { tenantId: string; line: Line | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [num, setNum] = useState(line?.from_number ?? "");
  const [pid, setPid] = useState(line?.phone_number_id ?? "");
  const connected = line?.status === "connected";
  const save = async (status: string) => {
    setBusy(true);
    const { error } = await supabaseBrowser().from("telephony_settings").upsert({
      tenant_id: tenantId, provider: status === "connected" ? "elevenlabs" : null, from_number: num.trim() || null,
      phone_number_id: pid.trim() || null, status,
    }, { onConflict: "tenant_id" });
    setBusy(false);
    if (error) { alert(error.message.includes("phone_number_id") ? "Run migration 12 first (Setup & environment)." : error.message); return; }
    setOpen(false); router.refresh();
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-2 text-left">
        <span className={`badge ${connected ? "badge-ok" : "badge-muted"}`}>{connected ? line?.from_number || "Connected" : "Not connected"}</span>
        <Pencil className="h-3.5 w-3.5 text-slate-400" />
      </button>
    );
  }
  return (
    <div className="flex min-w-[260px] flex-col gap-2">
      <input value={num} onChange={(e) => setNum(e.target.value)} placeholder="+8809…  (number callers see)" className="field-input !py-1.5 text-xs" />
      <input value={pid} onChange={(e) => setPid(e.target.value)} placeholder="ElevenLabs phone number ID (Vonage SIP)" className="field-input !py-1.5 font-mono text-xs" />
      <div className="flex gap-2">
        <button type="button" disabled={busy || !pid.trim()} onClick={() => save("connected")} className="btn btn-primary !px-3 !py-1.5 text-xs">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}Connect</button>
        {connected && <button type="button" disabled={busy} onClick={() => save("not_connected")} className="btn btn-ghost !px-3 !py-1.5 text-xs">Disconnect</button>}
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost !px-2 !py-1.5 text-xs" aria-label="Cancel"><X className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  );
}
