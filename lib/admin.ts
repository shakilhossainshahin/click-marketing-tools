import { supabaseServer } from "@/lib/supabase/server";
import { supabaseService } from "@/lib/supabase/service";

// Owner accounts that are always platform admins (plus any in PLATFORM_ADMIN_EMAILS, comma separated).
const OWNER_EMAILS = ["c.ontact@kinetiqsolution.com", "kinetiqsolution@gmail.com", "muck-frantic-pogo@duck.com"];
const allowList = () => [...OWNER_EMAILS, ...(process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",")].map((s) => s.trim().toLowerCase()).filter(Boolean);

/**
 * Platform (super) admin session. Every admin page calls this first.
 * - Owner emails (and the very first signed-in visitor while no admin exists) are added to platform_admins automatically.
 * - Once confirmed, `sb` reads with the server key so every agency's data shows regardless of row-level policies.
 *   `usb` stays the signed-in user's client (RPCs that check auth.uid(), e.g. platform_stats).
 */
export async function getAdmin() {
  const usb = await supabaseServer();
  const { data: { user } } = await usb.auth.getUser();
  const svc = supabaseService();
  let isAdmin = false;
  if (user) {
    const { data } = await usb.rpc("is_platform_admin");
    isAdmin = !!data;
    if (!isAdmin && svc) {
      const email = (user.email ?? "").toLowerCase();
      const { count } = await svc.from("platform_admins").select("user_id", { count: "exact", head: true });
      if (allowList().includes(email) || count === 0) {
        const { error } = await svc.from("platform_admins").upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
        isAdmin = !error;
      }
    }
  }
  const sb = (isAdmin && svc ? svc : usb) as unknown as typeof usb;
  return { sb, usb, email: user?.email ?? null, userId: user?.id ?? null, isAdmin };
}

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
