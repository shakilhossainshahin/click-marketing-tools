import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { CtaBanner, HomeHero, ModulesGrid, PricingBlock, StatsBand } from "@/components/marketing/Sections";
import { SITE_PAGES } from "@/lib/sitePages";

export const revalidate = 300; // cached page, refreshed every 5 minutes

/** Home = overview. Each topic has its own page; tiles lead there. */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const en = locale === "en";
  const tiles = SITE_PAGES.filter((p) => "eyebrow" in p.en);
  return (
    <>
      <HomeHero locale={locale} />
      <StatsBand locale={locale} />
      <section className="container-x pb-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {tiles.map((p) => { const c = (en ? p.en : p.bn) as { nav: string; title: string; sub: string }; return (
            <Link key={p.slug} href={`/${locale}/${p.slug}`} className="card card-hover reveal group p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand shadow-[0_0_24px_-6px_var(--brand)]"><Icon name={p.icons[0]} className="h-6 w-6" /></span>
              <h2 className="mt-5 text-lg font-bold">{c.nav}</h2><p className="mt-2 line-clamp-2 text-sm text-slate-600">{c.sub}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">{en ? "Explore" : "দেখুন"}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
            </Link>); })}
        </div>
      </section>
      <ModulesGrid locale={locale} limit={8} />
      <div className="-mt-10 pb-10 text-center"><Link href={`/${locale}/features`} className="btn-ghost">{en ? "See every feature" : "সব ফিচার দেখুন"}<ArrowRight className="h-4 w-4" /></Link></div>
      <PricingBlock locale={locale} />
      <CtaBanner locale={locale} />
    </>
  );
}
