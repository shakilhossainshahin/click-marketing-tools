"use client";
import { createBrowserClient } from "@supabase/ssr";
import { ROOT_DOMAIN, SUPABASE_KEY, SUPABASE_URL } from "./config";

let client: ReturnType<typeof createBrowserClient> | null = null;

/** Browser Supabase client. On the real domain the session cookie is shared across all agency subdomains. */
export function supabaseBrowser() {
  if (client) return client;
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const domain = host === ROOT_DOMAIN || host.endsWith(`.${ROOT_DOMAIN}`) ? `.${ROOT_DOMAIN}` : undefined;
  client = createBrowserClient(SUPABASE_URL, SUPABASE_KEY, { cookieOptions: domain ? { domain } : undefined });
  return client;
}
