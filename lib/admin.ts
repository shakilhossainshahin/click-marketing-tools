import { supabaseServer } from "@/lib/supabase/server";

/** Platform (super) admin session: who is signed in and whether they're on platform_admins. Every admin page calls this first. */
export async function getAdmin() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  let isAdmin = false;
  if (user) {
    const { data } = await sb.rpc("is_platform_admin");
    isAdmin = !!data;
  }
  return { sb, email: user?.email ?? null, userId: user?.id ?? null, isAdmin };
}

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
