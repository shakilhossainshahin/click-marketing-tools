import { createServerClient } from "@supabase/ssr";
import { type EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { ROOT_DOMAIN, SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Email confirmation link lands here. Confirms the account, then finishes whatever the person was
 * signing up for (stored in their user metadata as `pending`): create their agency, or join an agency portal.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const store = await cookies();
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: { getAll: () => store.getAll(), setAll: (l) => l.forEach(({ name, value, options }) => store.set(name, value, options)) },
  });
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = (url.searchParams.get("type") ?? "signup") as EmailOtpType;
  const next = url.searchParams.get("next");
  const fail = () => NextResponse.redirect(new URL("/bn/login?verified=1", url.origin));
  let ok = false;
  if (code) ok = !(await sb.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash) ok = !(await sb.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  if (!ok) return fail(); // link opened on another device: the email is confirmed, they just sign in

  const { data: { user } } = await sb.auth.getUser();
  const pending = (user?.user_metadata?.pending ?? null) as null | { kind: string; slug: string; agency_name?: string; full_name?: string; phone?: string; locale?: string };
  const onRoot = url.hostname === ROOT_DOMAIN || url.hostname.endsWith(`.${ROOT_DOMAIN}`);
  const portal = (slug: string) => (onRoot ? `https://${slug}.${ROOT_DOMAIN}/dashboard` : `${url.origin}/portal/${slug}/dashboard`);
  if (pending?.kind === "agency") {
    const { data } = await sb.rpc("register_agency", { p_name: pending.agency_name, p_slug: pending.slug, p_full_name: pending.full_name, p_phone: pending.phone, p_country: "BD", p_locale: pending.locale ?? "bn" });
    await sb.auth.updateUser({ data: { pending: null } });
    if (data?.[0]?.slug) return NextResponse.redirect(portal(data[0].slug));
  } else if (pending?.kind === "client") {
    await sb.rpc("join_as_client", { p_slug: pending.slug, p_full_name: pending.full_name, p_phone: pending.phone ?? null });
    await sb.auth.updateUser({ data: { pending: null } });
    return NextResponse.redirect(portal(pending.slug));
  }
  return NextResponse.redirect(new URL(next || "/bn/login", url.origin));
}
