import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { supabaseService } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
const fail = (error: string, status = 401) => NextResponse.json({ ok: false, error }, { status });

/**
 * Admin console sign-in. Client/agency emails are refused before any session exists.
 * First time (no account for the admin email yet) the password typed here becomes the admin password.
 * An unconfirmed admin account is confirmed here (email codes may not be set up yet).
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = (body.email ?? "").trim().toLowerCase(); const password = body.password ?? "";
  if (!isAdminEmail(email)) return fail("This isn't the admin account. Agency and client accounts can't sign in to the admin console.", 403);
  if (password.length < 8) return fail("Password must be at least 8 characters.", 400);
  const svc = supabaseService();
  if (svc) {
    const { data } = await svc.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const found = (data?.users ?? []).find((u) => (u.email ?? "").toLowerCase() === email);
    if (!found) {
      const { error } = await svc.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { role: "platform_admin" } });
      if (error) return fail(`Couldn't create the admin account: ${error.message}`, 500);
    } else if (!found.email_confirmed_at) {
      await svc.auth.admin.updateUserById(found.id, { email_confirm: true });
    }
  }
  const store = await cookies();
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: { getAll: () => store.getAll(), setAll: (l) => l.forEach(({ name, value, options }) => store.set(name, value, options)) },
  });
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return fail("Wrong admin password.");
  return NextResponse.json({ ok: true });
}
