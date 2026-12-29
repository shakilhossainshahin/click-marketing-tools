"use client";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function RequestServiceButton({ tenantId, code, bn }: { tenantId: string; code: string; bn: boolean }) {
  const [busy, setBusy] = useState(false); const router = useRouter();
  return <button disabled={busy} onClick={async () => { setBusy(true); await supabaseBrowser().rpc("request_service", { p_tenant: tenantId, p_service: code }); setBusy(false); router.refresh(); }}
    className="btn-primary w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{bn ? "অনুরোধ করুন" : "Request"}</button>;
}
