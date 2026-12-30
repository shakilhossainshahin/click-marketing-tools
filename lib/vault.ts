import { supabaseService } from "@/lib/supabase/service";

// Keys pasted in Super admin → Setup & environment. Stored privately in Supabase Storage (bucket platform-config),
// readable only with the server key; the Python API reads the same file (backend/cmt/secrets.py). Vercel env wins if both exist.
const BUCKET = "platform-config";
const FILE = "secrets.json";

export async function readVault(): Promise<Record<string, string>> {
  const svc = supabaseService();
  if (!svc) return {};
  const { data, error } = await svc.storage.from(BUCKET).download(FILE);
  if (error || !data) return {};
  try {
    const j = JSON.parse(await data.text()) as unknown;
    return j && typeof j === "object" ? (j as Record<string, string>) : {};
  } catch { return {}; }
}

export async function writeVault(patch: Record<string, string | null>): Promise<{ ok: boolean; error?: string }> {
  const svc = supabaseService();
  if (!svc) return { ok: false, error: "SUPABASE_SECRET_KEY is not set in Vercel" };
  await svc.storage.createBucket(BUCKET, { public: false });
  const cur = await readVault();
  for (const [k, v] of Object.entries(patch)) { if (v) cur[k] = v; else delete cur[k]; }
  const { error } = await svc.storage.from(BUCKET).upload(FILE, new Blob([JSON.stringify(cur)], { type: "application/json" }), { upsert: true, contentType: "application/json" });
  return error ? { ok: false, error: error.message } : { ok: true };
}
