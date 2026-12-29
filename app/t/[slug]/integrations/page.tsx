import { headers } from "next/headers";
import { Integrations } from "@/components/portal/Integrations";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
export default async function IntegrationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const h = await headers(); const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="integrations">
      <div className="mx-auto max-w-4xl"><Integrations tenantId={ctx.tenant.id} origin={origin} bn={ctx.locale === "bn"} canManage={["tenant_owner", "tenant_admin"].includes(ctx.role)} /></div>
    </PortalShell>
  );
}
