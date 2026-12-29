import { PortalShell } from "@/components/portal/PortalShell";
import { SettingsForm } from "@/components/portal/SettingsForm";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
export default async function Settings({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const { data: t } = await ctx.sb.from("tenants").select("id,name,phone,email,logo_url,brand_primary,brand_secondary,locale_default").eq("id", ctx.tenant.id).single();
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="settings">
      <div className="mx-auto max-w-6xl"><SettingsForm tenant={t!} bn={ctx.locale === "bn"} isOwner={["tenant_owner", "tenant_admin"].includes(ctx.role)} /></div>
    </PortalShell>
  );
}
