import { headers } from "next/headers";
import { PortalShell } from "@/components/portal/PortalShell";
import { SiteEditor } from "@/components/portal/SiteEditor";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { UpgradeCard } from "@/components/portal/UpgradeCard";
import { VisaEmbedCard } from "@/components/visa/VisaEmbedCard";
import { ConnectWebsite } from "@/components/portal/ConnectWebsite";
import type { PayInfo } from "@/components/portal/Checkout";
import { requirePortal } from "@/lib/portal";
import { ROOT_DOMAIN } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";
export default async function Website({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="website">{c}</PortalShell>;
  if (ctx.locked.has("website")) {
    const { data: pay } = await ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle();
    return shell(<UpgradeCard base={ctx.base} bn={bn} title={bn ? "ওয়েবসাইট" : "Website"} unlock={ctx.unlock["website"]} tenantId={ctx.tenant.id} pay={(pay?.value ?? {}) as PayInfo} canBuy={["tenant_owner", "tenant_admin"].includes(ctx.role)} />);
  }
  const { data: site } = await ctx.sb.from("tenant_sites").select("*").eq("tenant_id", ctx.tenant.id).maybeSingle();
  const h = await headers(); const host = h.get("x-forwarded-host") ?? h.get("host") ?? ""; const proto = h.get("x-forwarded-proto") ?? "https";
  const siteUrl = ctx.base ? `${proto}://${host}${ctx.base}` : `https://${slug}.${ROOT_DOMAIN}`;
  return shell(<div className="mx-auto max-w-5xl space-y-6">{site ? <SiteEditor site={site as never} siteUrl={siteUrl} previewUrl={`${ctx.base || ""}/?preview=1`} bn={bn} /> : null}<VisaEmbedCard slug={slug} bn={bn} pageUrl={`${siteUrl}/visa-check`} origin={`${proto}://${host}`} /><ConnectWebsite slug={slug} origin={`${proto}://${host}`} siteUrl={siteUrl} base={ctx.base} bn={bn} root={ROOT_DOMAIN} /></div>);
}
