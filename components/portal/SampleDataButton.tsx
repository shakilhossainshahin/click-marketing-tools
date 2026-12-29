"use client";
import { Database, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function SampleDataButton({ tenantId, bn }: { tenantId: string; bn: boolean }) {
  const [busy, setBusy] = useState(false); const router = useRouter();
  return (
    <button disabled={busy} onClick={async () => { setBusy(true); await supabaseBrowser().rpc("seed_sample_data", { p_tenant: tenantId }); setBusy(false); router.refresh(); }} className="btn-ghost !py-2.5">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}{bn ? "নমুনা ডেটা" : "Sample data"}
    </button>
  );
}
