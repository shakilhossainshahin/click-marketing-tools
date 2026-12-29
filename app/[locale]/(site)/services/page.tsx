import { PageHero } from "@/components/marketing/PageHero";
import { CtaBanner, ExpertGrid } from "@/components/marketing/Sections";
import { heroFor } from "@/lib/sitePages";

export const revalidate = 300; // cached page, refreshed every 5 minutes
export default async function Services({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const h = heroFor("services", locale);
  return (<><PageHero eyebrow={h.eyebrow} title={h.title} sub={h.sub} icons={h.icons} hue={h.hue} cta={{ href: `/${locale}/contact`, label: locale === "en" ? "Talk to a specialist" : "বিশেষজ্ঞের সাথে কথা বলুন" }} />
    <ExpertGrid locale={locale} /><CtaBanner locale={locale} /></>);
}
