import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { InstallApp } from "@/components/portal/InstallApp";
import { getTenant } from "@/lib/portal";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = await getTenant(slug);
  const host = (await headers()).get("host") ?? "";
  const base = host.startsWith(`${slug}.`) ? "" : `/portal/${slug}`;
  return {
    title: { default: t?.name ?? "Portal", template: `%s · ${t?.name ?? "Portal"}` },
    manifest: `${base}/app-manifest`,
    appleWebApp: { capable: true, title: t?.name ?? "Portal", statusBarStyle: "black-translucent" },
    icons: { apple: t?.logo_url ?? "/apple-icon.png" },
  };
}
export const viewport: Viewport = { themeColor: "#07060a", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<InstallApp /></>;
}
