"use client";
import { Check, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function AdminActions({ kind, id }: { kind: "payment" | "service"; id: string }) {
  const [busy, setBusy] = useState(""); const router = useRouter(); const sb = supabaseBrowser();
  async function act(ok: boolean) {
    setBusy(ok ? "ok" : "no");
    const reason = ok ? null : prompt("Reason (optional)") ?? null;
    const r = kind === "payment"
      ? ok ? await sb.rpc("approve_payment", { p_payment: id }) : await sb.rpc("reject_payment", { p_payment: id, p_reason: reason })
      : await sb.rpc("approve_service", { p_activation: id, p_approve: ok, p_reason: reason });
    setBusy(""); if (r.error) alert(r.error.message); router.refresh();
  }
  return (
    <span className="flex gap-2">
      <button onClick={() => act(true)} disabled={!!busy} className="btn-primary !px-3 !py-2 text-xs">{busy === "ok" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}Approve</button>
      <button onClick={() => act(false)} disabled={!!busy} className="btn-ghost !px-3 !py-2 text-xs">{busy === "no" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}Reject</button>
    </span>
  );
}
