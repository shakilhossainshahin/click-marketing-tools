import Link from "next/link";
import { api } from "@/lib/api";
import { getMessages, pick } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";

// Reads live data from the API, so render per request (never at build time).
export const dynamic = "force-dynamic";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getMessages(locale);
  const catalog = await api.catalog();
  const modules = catalog.services.filter((s) => s.category !== "expert_service");
  const expert = catalog.services.filter((s) => s.category === "expert_service");
  const cheapest = Math.min(...catalog.plans.map((p) => p.monthly_price));

  return (
    <>
      <section className="bg-gradient-to-b from-blue-50 to-white">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center">
          <h1 className="text-3xl font-bold leading-tight md:text-5xl">{t.hero.title}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">{t.hero.subtitle}</p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href={`/${locale}/pricing`} className="rounded-lg bg-brand px-6 py-3 font-medium text-white">{t.hero.cta}</Link>
            <Link href={`/${locale}/pricing`} className="rounded-lg border border-slate-200 px-6 py-3 font-medium">{t.hero.secondary}</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-3">
        {t.benefits.map((b) => (
          <div key={b.title} className="rounded-2xl border border-slate-100 p-6 shadow-sm">
            <h3 className="text-lg font-semibold">{b.title}</h3>
            <p className="mt-2 text-slate-600">{b.body}</p>
          </div>
        ))}
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold md:text-3xl">{t.features.title}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((s) => (
            <div key={s.code} className="rounded-xl border border-slate-100 p-5">
              <h3 className="font-semibold">{pick(s, "name", locale)}</h3>
              <p className="mt-1 text-sm text-slate-600">{pick(s, "description", locale)}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-12 text-xl font-bold">{t.features.expert}</h3>
        <p className="mt-1 text-slate-600">{t.features.expertNote}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {expert.map((s) => (
            <div key={s.code} className="rounded-xl bg-slate-50 p-5">
              <h4 className="font-semibold">{pick(s, "name", locale)}</h4>
              <p className="mt-1 text-sm text-slate-600">{pick(s, "description", locale)}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold md:text-3xl">{t.how.title}</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {t.how.steps.map((step, i) => (
              <li key={step} className="rounded-xl bg-white p-5 shadow-sm">
                <span className="text-sm font-bold text-brand">{i + 1}</span>
                <p className="mt-1 font-semibold">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-16 text-center">
        <p className="text-slate-600">{t.pricing.teaser}</p>
        <p className="mt-1 text-4xl font-bold">{formatMoney(cheapest, catalog.currency, locale)}<span className="text-base font-normal text-slate-500">{t.pricing.perMonth}</span></p>
        <Link href={`/${locale}/pricing`} className="mt-6 inline-block rounded-lg bg-brand px-6 py-3 font-medium text-white">{t.pricing.compare}</Link>
      </section>
    </>
  );
}
