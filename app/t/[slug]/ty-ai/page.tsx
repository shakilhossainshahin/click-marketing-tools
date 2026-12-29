import type { PayInfo } from "@/components/portal/Checkout";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { TyAiStudio } from "@/components/portal/TyAiStudio";
import { UpgradeCard } from "@/components/portal/UpgradeCard";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
export default async function TyAi({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="ty-ai">{c}</PortalShell>;
  if (ctx.locked.has("ty-ai")) {
    const { data: pay } = await ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle();
    return shell(<UpgradeCard base={ctx.base} bn={bn} title="TY AI" unlock={ctx.unlock["ty-ai"]} tenantId={ctx.tenant.id} pay={(pay?.value ?? {}) as PayInfo} canBuy={["tenant_owner", "tenant_admin"].includes(ctx.role)} />);
  }
  return shell(<div className="mx-auto max-w-6xl"><TyAiStudio tenantId={ctx.tenant.id} slug={slug} bn={bn} aiLive={!!process.env.OPENAI_API_KEY} /></div>);
}
