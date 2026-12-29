import { PageHero } from "@/components/marketing/PageHero";
import { CtaBanner, ModulesGrid, Spotlights } from "@/components/marketing/Sections";
import { heroFor } from "@/lib/sitePages";

export const revalidate = 300; // cached page, refreshed every 5 minutes
export default async function Features({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const h = heroFor("features", locale);
  return (<><PageHero eyebrow={h.eyebrow} title={h.title} sub={h.sub} icons={h.icons} hue={h.hue} cta={{ href: `/${locale}/register`, label: locale === "en" ? "Start free trial" : "ফ্রি ট্রায়াল শুরু" }} />
    <ModulesGrid locale={locale} /><Spotlights locale={locale} /><CtaBanner locale={locale} /></>);
}
