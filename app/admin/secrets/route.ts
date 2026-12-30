import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { VAULT_NAMES } from "@/lib/env";
import { writeVault } from "@/lib/vault";

export const dynamic = "force-dynamic";

/** Platform admin saves (or clears) server keys from the Setup & environment page. Values are never returned. */
export async function POST(req: Request) {
  const a = await getAdmin();
  if (!a.isAdmin) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { values?: Record<string, unknown> };
  const patch: Record<string, string | null> = {};
  for (const [k, v] of Object.entries(body.values ?? {})) {
    if (VAULT_NAMES.includes(k)) patch[k] = typeof v === "string" && v.trim() ? v.trim() : null;
  }
  if (!Object.keys(patch).length) return NextResponse.json({ ok: false, error: "nothing_to_save" }, { status: 400 });
  const r = await writeVault(patch);
  return NextResponse.json(r, { status: r.ok ? 200 : 500 });
}
