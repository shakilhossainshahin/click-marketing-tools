import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { UpgradeCard } from "@/components/portal/UpgradeCard";
import type { PayInfo } from "@/components/portal/Checkout";
import { CallLog, type CallRow } from "@/components/voice/CallLog";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";

/** Every call with summary, transcript and recording; filter by status and direction. */
export default async function Calls({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="call-center">{c}</PortalShell>;
  if (ctx.locked.has("calls")) {
    const { data: pay } = await ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle();
    return shell(<UpgradeCard base={ctx.base} bn={bn} title={bn ? "কল লগ" : "Call log"} unlock={ctx.unlock["calls"]} tenantId={ctx.tenant.id} pay={(pay?.value ?? {}) as PayInfo} canBuy={["tenant_owner", "tenant_admin"].includes(ctx.role)} />);
  }
  const { data } = await ctx.sb.from("calls").select("*, call_agents(name), crm_leads(full_name), clients(full_name)").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }).limit(300);
  return shell(
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="animate-fade-up"><h1 className="h-title">{bn ? "কল লগ" : "Call log"}</h1><p className="mt-1 text-sm text-slate-500">{bn ? "প্রতিটি কলের ফলাফল, সারাংশ, ট্রান্সক্রিপ্ট ও রেকর্ডিং" : "Outcome, summary, transcript and recording of every call"}</p></div>
      <CallLog calls={(data ?? []) as unknown as CallRow[]} bn={bn} base={ctx.base} />
    </div>
  );
}
