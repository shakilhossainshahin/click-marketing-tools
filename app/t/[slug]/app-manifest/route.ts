import { supabaseServer } from "@/lib/supabase/server";

/** Per-agency PWA manifest: the portal installs as an app with the agency's name, logo and colour. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sb = await supabaseServer();
  const { data } = await sb.rpc("tenant_public", { p_slug: slug });
  const t = (Array.isArray(data) ? data[0] : data) as { name: string; logo_url: string | null; brand_primary: string | null } | undefined;
  const host = new URL(req.url).host;
  const base = host.startsWith(`${slug}.`) ? "" : `/portal/${slug}`;
  const color = t?.brand_primary && t.brand_primary.toLowerCase() !== "#1d4ed8" ? t.brand_primary : "#ff7a1a";
  const icons = t?.logo_url
    ? [{ src: t.logo_url, sizes: "512x512", type: "image/png", purpose: "any" }, { src: "/brand/logo-192.png", sizes: "192x192", type: "image/png" }]
    : [{ src: "/brand/logo-192.png", sizes: "192x192", type: "image/png" }, { src: "/brand/logo-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }];
  return Response.json({
    name: t?.name ?? "Click Marketing Tools", short_name: (t?.name ?? "CMT").slice(0, 12), id: `${base || "/"}?app=${slug}`,
    start_url: `${base}/dashboard`, scope: base || "/", display: "standalone", orientation: "portrait",
    background_color: "#07060a", theme_color: color, icons,
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=600" } });
}
