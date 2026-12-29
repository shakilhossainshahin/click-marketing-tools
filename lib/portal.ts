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

/** Signed-in identity from the session JWT, verified locally (no auth-server round trip; refreshes if expired). */
export const getIdentity = cache(async () => {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims().catch(() => ({ data: null }));
  const c = data?.claims as { sub?: string; email?: string } | undefined;
  return { sb, user: c?.sub ? { id: c.sub, email: c.email ?? "" } : null };
});

/** The signed-in user and their role in this tenant (null when signed out or not a member). */
export async function getMember(tenantId: string) {
  const { sb, user } = await getIdentity();
  if (!user) return { sb, user: null, role: null as string | null };
  const { data } = await sb.from("memberships").select("role,status").eq("tenant_id", tenantId).eq("user_id", user.id).maybeSingle();
  return { sb, user, role: data?.status === "active" ? (data.role as string) : null };
}

export const STAFF_ROLES = ["tenant_owner", "tenant_admin", "staff"];

export type Unlock = { service: string; plans: string[] | null; addon_price: number | null; category: string | null };
export type PortalCtx = {
  tenant: PortalTenant; user_id: string | null; role: string | null; user_name: string | null; plan: string | null; plan_status: string | null;
  period_end: string | null; locked: string[]; unlock: Record<string, Unlock>; unread: number;
};

/** Everything a portal page needs in ONE database call (tenant, role, name, plan locks, unread). Cached per request. */
export const getPortal = cache(async (slug: string) => {
  const { sb, user } = await getIdentity();
  const { data } = await sb.rpc("portal_context", { p_slug: slug });
  return { sb, user, ctx: (data ?? null) as PortalCtx | null };
});

/** Guard for signed-in portal pages: tenant + member + role, or redirect to the portal sign-in. */
export async function requirePortal(slug: string, opts: { staff?: boolean } = {}) {
  const { redirect } = await import("next/navigation");
  const { sb, user, ctx } = await getPortal(slug);
  if (!ctx) return null;
  const base = await portalBase(slug);
  if (!user || !ctx.role) redirect(`${base}/login`);
  if (opts.staff && !STAFF_ROLES.includes(ctx.role!)) redirect(`${base}/dashboard`);
  return { tenant: ctx.tenant, base, sb, user: user!, role: ctx.role!, userName: ctx.user_name || user!.email || "", locale: ctx.tenant.locale_default,
           locked: new Set(ctx.locked), unlock: ctx.unlock, unread: ctx.unread, plan: ctx.plan };
}
