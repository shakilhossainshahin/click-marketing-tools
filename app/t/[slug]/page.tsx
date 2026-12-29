import { SiteView, type Site } from "@/components/site/SiteView";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { getMember, getTenant, portalBase, STAFF_ROLES } from "@/lib/portal";
import PortalLogin from "./login/page";

export const dynamic = "force-dynamic";

/** Agency address: their public website when published (staff can ?preview it), otherwise the branded sign-in. */
export default async function PortalHome({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { slug } = await params; const sp = await searchParams;
  const tenant = await getTenant(slug);
  if (!tenant) return <TenantNotFound slug={slug} />;
  const base = await portalBase(slug);
  const { sb, role } = await getMember(tenant.id);
  const { data: pub } = await sb.rpc("site_public", { p_slug: slug });
  if (pub && !sp.preview) return <SiteView site={pub as Site} base={base} />;
  if (sp.preview && role && STAFF_ROLES.includes(role)) {
    const { data: s } = await sb.from("tenant_sites").select("*").eq("tenant_id", tenant.id).maybeSingle();
    if (s) return <SiteView site={{ ...(s as unknown as Site), tenant: { name: tenant.name, slug, logo_url: tenant.logo_url, brand_primary: tenant.brand_primary, brand_secondary: tenant.brand_secondary, locale_default: tenant.locale_default } }} base={base} preview />;
  }
  return PortalLogin({ params: Promise.resolve({ slug }) });
}
