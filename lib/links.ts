// Client-safe URL helpers for moving between the marketing site and agency portals.
import { ROOT_DOMAIN } from "@/lib/supabase/config";

/** URL of a page inside an agency portal, from wherever the browser currently is. */
export function portalUrl(slug: string, path = ""): string {
  if (typeof window === "undefined") return `/portal/${slug}${path}`;
  const host = window.location.hostname;
  if (host === ROOT_DOMAIN || host.endsWith(`.${ROOT_DOMAIN}`)) return `https://${slug}.${ROOT_DOMAIN}${path || "/"}`;
  return `/portal/${slug}${path}`;
}

export async function apiPost<T>(path: string, body: unknown, token?: string): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`/api/py${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  let data: unknown = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { ok: res.ok, status: res.status, data: data as T };
}
