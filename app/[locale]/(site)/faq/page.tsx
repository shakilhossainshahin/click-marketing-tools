import { PageHero } from "@/components/marketing/PageHero";
import { CtaBanner, FaqBlock } from "@/components/marketing/Sections";
import { heroFor } from "@/lib/sitePages";

export const revalidate = 300; // cached page, refreshed every 5 minutes
export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const h = heroFor("faq", locale);
  return (<><PageHero eyebrow={h.eyebrow} title={h.title} sub={h.sub} icons={h.icons} hue={h.hue} /><FaqBlock locale={locale} /><CtaBanner locale={locale} /></>);
}
