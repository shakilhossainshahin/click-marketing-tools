import { PortalShell } from "@/components/portal/PortalShell";
import { ProfileForm } from "@/components/portal/ProfileForm";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
export default async function Profile({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug);
  if (!ctx) return <TenantNotFound slug={slug} />;
  const [{ data: p }, { data: c }] = await Promise.all([
    ctx.sb.from("profiles").select("full_name,phone,locale").eq("user_id", ctx.user.id).maybeSingle(),
    ctx.sb.from("clients").select("id,passport_no,passport_expiry,date_of_birth,address").eq("tenant_id", ctx.tenant.id).eq("user_id", ctx.user.id).maybeSingle(),
  ]);
  const init: Record<string, string> = Object.fromEntries(Object.entries({ ...p, ...c }).map(([k, v]) => [k, v == null ? "" : String(v)]));
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="profile">
      <div className="mx-auto max-w-3xl"><ProfileForm userId={ctx.user.id} clientId={c?.id ?? null} initial={init} bn={ctx.locale === "bn"} email={ctx.user.email ?? ""} /></div>
    </PortalShell>
  );
}
