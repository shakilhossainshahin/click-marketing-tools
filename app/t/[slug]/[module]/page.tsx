import { notFound } from "next/navigation";
import { ModuleTable } from "@/components/portal/ModuleTable";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { MODULES, type NavKey } from "@/lib/modules";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";

/** Every data module (leads, clients, files, payments…) is this one page driven by lib/modules.ts. */
export default async function ModulePage({ params }: { params: Promise<{ slug: string; module: string }> }) {
  const { slug, module } = await params;
  if (!MODULES[module]) notFound();
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active={module as NavKey}>
      <div className="mx-auto max-w-7xl"><ModuleTable moduleKey={module} tenantId={ctx.tenant.id} locale={ctx.locale} /></div>
    </PortalShell>
  );
}
