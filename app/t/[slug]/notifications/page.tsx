import { NotificationsList } from "@/components/portal/NotificationsList";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
export default async function Notifications({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug);
  if (!ctx) return <TenantNotFound slug={slug} />;
  const { data } = await ctx.sb.from("notifications").select("id,type,title,body,link,read_at,created_at").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }).limit(100);
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="notifications">
      <div className="mx-auto max-w-3xl"><NotificationsList initial={data ?? []} tenantId={ctx.tenant.id} userId={ctx.user.id} base={ctx.base} bn={ctx.locale === "bn"} /></div>
    </PortalShell>
  );
}
