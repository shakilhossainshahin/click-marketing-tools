import { NextResponse, type NextRequest } from "next/server";
import { resolveHost } from "@/lib/host";
import { defaultLocale, isLocale } from "@/lib/i18n";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "clickmarketingtools.com";

/**
 * Host-based routing (Step 4):
 *   root / www            -> /[locale]/...            marketing site
 *   admin.<root>          -> /admin/...               platform admin (auth enforced server-side)
 *   <slug>.<root>         -> /t/<slug>/...            tenant portal
 * Local dev: http://demo.localhost:3000, or ?tenant=demo on localhost.
 */
export function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const { pathname, searchParams } = url;
  // Embeddable widgets (visa check iframe) work on every host, untouched by locale or tenant routing.
  if (pathname.startsWith("/embed/")) return NextResponse.next();
  const host = req.headers.get("host") ?? "";
  let { surface, slug } = resolveHost(host, ROOT);

  const devTenant = searchParams.get("tenant");
  if (devTenant && process.env.NODE_ENV !== "production") { surface = "portal"; slug = devTenant; }

  if (surface === "admin") {
    if (!pathname.startsWith("/admin")) { url.pathname = `/admin${pathname === "/" ? "" : pathname}`; return NextResponse.rewrite(url); }
    return NextResponse.next();
  }
  if (surface === "portal" && slug) {
    url.pathname = `/t/${slug}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }
  // Path-based portal (works on any host, e.g. the vercel.app address): /portal/<slug>/... -> /t/<slug>/...
  const pm = pathname.match(/^\/portal\/([a-z0-9-]{3,30})(\/.*)?$/);
  if (pm) { url.pathname = `/t/${pm[1]}${pm[2] ?? ""}`; return NextResponse.rewrite(url); }
  // custom domains are resolved in Step 4 (feature flag); for now they get the marketing site.
  // Never expose internal route groups on the marketing host.
  if (pathname.startsWith("/admin") || pathname.startsWith("/auth/")) return NextResponse.next(); // these check auth themselves
  if (pathname.startsWith("/t/")) {
    url.pathname = `/${defaultLocale}`; return NextResponse.redirect(url);
  }
  const first = pathname.split("/")[1] ?? "";
  if (!isLocale(first)) { url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`; return NextResponse.redirect(url); }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
