import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getMessages } from "@/lib/i18n";

export function generateStaticParams() {
  return [{ locale: "bn" }, { locale: "en" }]; // pre-render both languages; pages refresh every 5 minutes
}

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getMessages(locale);
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader locale={locale} t={t} />
      <main className="flex-1">{children}</main>
      <SiteFooter locale={locale} t={t} />
    </div>
  );
}
