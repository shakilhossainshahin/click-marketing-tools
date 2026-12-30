import { notFound, redirect } from "next/navigation";
import { SiteView, type Site } from "@/components/site/SiteView";
import { getTenant, portalBase } from "@/lib/portal";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
/** Agency website page: services */
export default async function SitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getTenant(slug);
  if (!tenant) notFound();
  const sb = await supabaseServer();
  const { data } = await sb.rpc("site_public", { p_slug: slug });
  // No published website yet: send visitors to the agency's branded sign-in instead of a bare 404.
  if (!data) redirect((await portalBase(slug)) || "/");
  return <SiteView site={data as Site} base={await portalBase(slug)} page="services" />;
}
