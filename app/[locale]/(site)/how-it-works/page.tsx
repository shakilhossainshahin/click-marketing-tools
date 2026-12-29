import { PageHero } from "@/components/marketing/PageHero";
import { CtaBanner, HowSteps, StatsBand } from "@/components/marketing/Sections";
import { heroFor } from "@/lib/sitePages";

export const revalidate = 300; // cached page, refreshed every 5 minutes
export default async function HowItWorks({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const h = heroFor("how-it-works", locale);
  return (<><PageHero eyebrow={h.eyebrow} title={h.title} sub={h.sub} icons={h.icons} hue={h.hue} cta={{ href: `/${locale}/register`, label: locale === "en" ? "Get my portal" : "আমার পোর্টাল চাই" }} />
    <HowSteps locale={locale} /><StatsBand locale={locale} /><CtaBanner locale={locale} /></>);
}
