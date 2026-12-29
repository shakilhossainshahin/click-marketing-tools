import { notFound, redirect } from "next/navigation";
import { ClientDocs } from "@/components/client/ClientDocs";
import { ClientFiles, ClientPayments } from "@/components/client/ClientViews";
import { ModuleTable } from "@/components/portal/ModuleTable";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { UpgradeCard } from "@/components/portal/UpgradeCard";
import { getEntitlements } from "@/lib/entitlements";
import { MODULES, type NavKey } from "@/lib/modules";
import { requirePortal, STAFF_ROLES } from "@/lib/portal";

export const dynamic = "force-dynamic";
const CLIENT_MODULES = ["files", "documents", "payments"];

/** Every data module is this page. Staff get the live table (or an upgrade card if the plan lacks it); clients get their own views. */
export default async function ModulePage({ params }: { params: Promise<{ slug: string; module: string }> }) {
  const { slug, module } = await params;
  if (!MODULES[module]) notFound();
  const ctx = await requirePortal(slug);
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active={module as NavKey}>{c}</PortalShell>;

  if (!STAFF_ROLES.includes(ctx.role)) {
    if (!CLIENT_MODULES.includes(module)) redirect(`${ctx.base}/dashboard`);
    const { data: client } = await ctx.sb.from("clients").select("id").eq("tenant_id", ctx.tenant.id).eq("user_id", ctx.user.id).maybeSingle();
    if (!client) redirect(`${ctx.base}/dashboard`);
    if (module === "files") {
      const { data } = await ctx.sb.from("applications").select("id,file_no,destination_country,visa_type,stage,total_fee,currency,expected_departure,application_events(note,stage,created_at)").eq("client_id", client.id).order("created_at", { ascending: false });
      return shell(<div className="mx-auto max-w-4xl"><ClientFiles apps={(data ?? []) as never} bn={bn} agency={ctx.tenant.name} /></div>);
    }
    if (module === "documents") {
      const { data } = await ctx.sb.from("client_documents").select("id,doc_type,status,file_path,note,expires_at").eq("client_id", client.id).order("created_at");
      return shell(<div className="mx-auto max-w-4xl"><ClientDocs docs={data ?? []} tenantId={ctx.tenant.id} clientId={client.id} bn={bn} /></div>);
    }
    const [{ data: pays }, { data: apps }] = await Promise.all([
      ctx.sb.from("client_payments").select("id,amount,currency,method,reference,paid_at").eq("client_id", client.id).order("paid_at", { ascending: false }),
      ctx.sb.from("applications").select("total_fee").eq("client_id", client.id).neq("stage", "cancelled"),
    ]);
    return shell(<div className="mx-auto max-w-4xl"><ClientPayments pays={pays ?? []} fee={(apps ?? []).reduce((a, x) => a + x.total_fee, 0)} bn={bn} /></div>);
  }

  const { locked, serviceFor } = await getEntitlements(ctx.tenant.id);
  if (locked.has(module)) {
    const { data: svc } = await ctx.sb.from("services").select("included_in_plans").eq("code", serviceFor[module]).maybeSingle();
    return shell(<UpgradeCard base={ctx.base} bn={bn} title={bn ? MODULES[module].title[0] : MODULES[module].title[1]} plans={(svc?.included_in_plans ?? []).map((p: string) => p[0].toUpperCase() + p.slice(1))} />);
  }
  return shell(<div className="mx-auto max-w-7xl"><ModuleTable moduleKey={module} tenantId={ctx.tenant.id} locale={ctx.locale} /></div>);
}
