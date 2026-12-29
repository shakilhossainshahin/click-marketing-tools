// Public Supabase values (safe in the browser). Env vars override; the defaults let the app work
// before anything is configured on Vercel.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://kyonfdjhulqeshteluzk.supabase.co";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_Z2SXVUdh5VqE-J4rhldKJw_bvaOTMxd";
export const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "clickmarketingtools.com";
