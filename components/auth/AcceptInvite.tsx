"use client";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Signed-in user accepts an invitation and lands on the agency dashboard. */
export function AcceptInvite({ token, base, bn }: { token: string; base: string; bn: boolean }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  return (
    <div className="space-y-3">
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
      <button disabled={busy} className="btn-primary w-full !py-3.5" onClick={async () => {
        setBusy(true); setErr("");
        const { error } = await supabaseBrowser().rpc("accept_invitation", { p_token: token });
        if (error) { setErr(/mismatch/.test(error.message) ? (bn ? "এই ইনভাইট অন্য ইমেইলের জন্য।" : "This invite is for a different email.") : error.message); setBusy(false); return; }
        window.location.href = `${base}/dashboard`;
      }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{bn ? "টিমে যোগ দিন" : "Join the team"}</button>
    </div>
  );
}
