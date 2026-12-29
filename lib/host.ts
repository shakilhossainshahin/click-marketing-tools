// Same rules as backend/cmt/tenancy.py, used by middleware (edge) without a network call.
export type Surface = "marketing" | "admin" | "portal" | "custom_domain";

export function resolveHost(rawHost: string, rootDomain: string): { surface: Surface; slug: string | null } {
  const h = (rawHost || "").trim().toLowerCase().split(":")[0].replace(/\.$/, "");
  const root = rootDomain.toLowerCase();
  if (["", root, `www.${root}`, "localhost", "127.0.0.1"].includes(h)) return { surface: "marketing", slug: null };
  for (const base of [root, "localhost"]) {
    if (h.endsWith(`.${base}`)) {
      const sub = h.slice(0, -(base.length + 1));
      if (sub.includes(".")) return { surface: "custom_domain", slug: null };
      if (sub === "www") return { surface: "marketing", slug: null };
      if (sub === "admin") return { surface: "admin", slug: null };
      return { surface: "portal", slug: sub };
    }
  }
  // Vercel preview/production URLs (*.vercel.app) show the marketing site.
  if (h.endsWith(".vercel.app")) return { surface: "marketing", slug: null };
  return { surface: "custom_domain", slug: null };
}
