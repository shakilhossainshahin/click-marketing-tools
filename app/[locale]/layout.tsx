import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { getMessages, isLocale } from "@/lib/i18n";

export default async function MarketingLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getMessages(locale);
  return (
    <div lang={locale}>
      <SiteHeader locale={locale} t={t} />
      <main>{children}</main>
      <SiteFooter t={t} />
    </div>
  );
}
