import { PortalShell } from "@/components/portal/PortalShell";
import { StaffManager } from "@/components/portal/StaffManager";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
export default async function Staff({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="staff">
      <div className="mx-auto max-w-4xl"><StaffManager tenantId={ctx.tenant.id} base={ctx.base} bn={ctx.locale === "bn"} canManage={["tenant_owner", "tenant_admin"].includes(ctx.role)} /></div>
    </PortalShell>
  );
}
