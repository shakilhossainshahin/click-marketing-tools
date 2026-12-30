import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { supabaseService } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

/** Signed-in admin changes the admin console password (separate from any agency/client password). */
export async function POST(req: Request) {
  const a = await getAdmin();
  if (!a.isAdmin || !a.userId) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!password || password.length < 8) return NextResponse.json({ ok: false, error: "At least 8 characters." }, { status: 400 });
  const svc = supabaseService();
  if (!svc) return NextResponse.json({ ok: false, error: "SUPABASE_SECRET_KEY missing" }, { status: 500 });
  const { error } = await svc.auth.admin.updateUserById(a.userId, { password });
  return NextResponse.json(error ? { ok: false, error: error.message } : { ok: true }, { status: error ? 500 : 200 });
}
