import { cache } from "react";
import { MODULE_SERVICE } from "@/lib/modules";
import { supabaseServer } from "@/lib/supabase/server";

export type Ent = { plan: string; status: string; cycle: string; period_end: string; days_left: number; all_unlocked: boolean; services: string[]; pending: string[] };

/** Plan entitlements for a tenant + which modules are locked (cached per request). */
export const getEntitlements = cache(async (tenantId: string) => {
  const sb = await supabaseServer();
  const [{ data: ent }, { data: map }] = await Promise.all([
    sb.rpc("my_entitlements", { p_tenant: tenantId }),
    sb.from("platform_settings").select("value").eq("key", "module_services").maybeSingle(),
  ]);
  const e = (ent ?? null) as Ent | null;
  const services = (map?.value as Record<string, string>) ?? MODULE_SERVICE;
  const locked = new Set<string>();
  if (e && !e.all_unlocked) for (const [mod, svc] of Object.entries(services)) if (!e.services.includes(svc)) locked.add(mod);
  return { ent: e, locked, serviceFor: services };
});
