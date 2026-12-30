import { supabaseServer } from "@/lib/supabase/server";
import { supabaseService } from "@/lib/supabase/service";

/**
 * The admin console has its own account, separate from every agency/client login.
 * Only these emails can enter /admin (default: the platform owner's admin email; override with ADMIN_EMAILS, comma separated).
 */
export const adminEmails = () =>
  (process.env.ADMIN_EMAILS || "muck-frantic-pogo@duck.com").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
export const isAdminEmail = (email: string | null | undefined) => !!email && adminEmails().includes(email.toLowerCase());

/**
 * Admin session. Every admin page calls this first.
 * - Only an admin email counts as admin; any client account is refused even if it was ever added to platform_admins
 *   (stale entries are removed, so client logins never get admin rights in the database either).
 * - Once confirmed, `sb` reads with the server key so every agency's data shows; `usb` is the signed-in client (RPCs using auth.uid()).
 */
export async function getAdmin() {
  const usb = await supabaseServer();
  const { data: { user } } = await usb.auth.getUser();
  const svc = supabaseService();
  let isAdmin = false;
  let problem: string | null = null;
  if (user && isAdminEmail(user.email)) {
    if (!svc) {
      const { data } = await usb.rpc("is_platform_admin");
      isAdmin = !!data;
      if (!isAdmin) problem = "SUPABASE_SECRET_KEY is missing in Vercel, so the admin account can't be activated.";
    } else {
      const { error } = await svc.from("platform_admins").upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
      if (error) problem = `Couldn't activate the admin account: ${error.message}`;
      else {
        isAdmin = true;
        if (adminEmails().length === 1) await svc.from("platform_admins").delete().neq("user_id", user.id);
      }
    }
  }
  const sb = (isAdmin && svc ? svc : usb) as unknown as typeof usb;
  return { sb, usb, email: user?.email ?? null, userId: user?.id ?? null, isAdmin, problem };
}

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
