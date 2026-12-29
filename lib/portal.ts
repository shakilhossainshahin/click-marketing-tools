import { headers } from "next/headers";
import { cache } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { ROOT_DOMAIN } from "@/lib/supabase/config";

export type PortalTenant = {
  id: string; name: string; slug: string; status: string; logo_url: string | null;
  brand_primary: string; brand_secondary: string; locale_default: string; timezone: string; allow_client_signup: boolean;
};

/** Public branding for a portal (anon-safe database function). Cached per request. */
export const getTenant = cache(async (slug: string): Promise<PortalTenant | null> => {
  const sb = await supabaseServer();
  const { data } = await sb.rpc("tenant_public", { p_slug: slug });
  return (data?.[0] as PortalTenant) ?? null;
});

/**
 * Where portal links start. On <slug>.clickmarketingtools.com (or <slug>.localhost) the portal is at "/",
 * everywhere else (e.g. the vercel.app address) it lives under /portal/<slug>.
 */
export async function portalBase(slug: string): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(":")[0].toLowerCase();
  const onSub = host === `${slug}.${ROOT_DOMAIN}` || host === `${slug}.localhost`;
  return onSub ? "" : `/portal/${slug}`;
}

/** The signed-in user and their role in this tenant (null when signed out or not a member). */
export async function getMember(tenantId: string) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { sb, user: null, role: null as string | null };
  const { data } = await sb.from("memberships").select("role,status").eq("tenant_id", tenantId).eq("user_id", user.id).maybeSingle();
  return { sb, user, role: data?.status === "active" ? (data.role as string) : null };
}

export const STAFF_ROLES = ["tenant_owner", "tenant_admin", "staff"];

/** Guard for signed-in portal pages: tenant + member + role, or redirect to the portal sign-in. */
export async function requirePortal(slug: string, opts: { staff?: boolean } = {}) {
  const { redirect } = await import("next/navigation");
  const tenant = await getTenant(slug);
  if (!tenant) return null;
  const base = await portalBase(slug);
  const { sb, user, role } = await getMember(tenant.id);
  if (!user || !role) redirect(`${base}/login`);
  if (opts.staff && !STAFF_ROLES.includes(role!)) redirect(`${base}/dashboard`);
  const { data: profile } = await sb.from("profiles").select("full_name").eq("user_id", user!.id).maybeSingle();
  return { tenant, base, sb, user: user!, role: role!, userName: profile?.full_name || user!.email || "", locale: tenant.locale_default };
}
