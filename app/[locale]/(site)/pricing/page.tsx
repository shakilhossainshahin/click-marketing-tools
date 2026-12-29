import { Check, Minus, ShieldCheck } from "lucide-react";
import { Faq } from "@/components/Faq";
import { Icon } from "@/components/Icon";
import { PricingTable } from "@/components/PricingTable";
import { api } from "@/lib/api";
import { getMessages, pick } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { fill } from "@/lib/t";

// Reads live data from the API, so render per request (never at build time).
export const dynamic = "force-dynamic";

export default async function Pricing({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = getMessages(locale);
  const t = m.pricing;
  const catalog = await api.catalog();
  const addons = catalog.services.filter((s) => s.category === "addon");
  const expert = catalog.services.filter((s) => s.category === "expert_service");

  return (
    <>
      <section className="relative -mt-16 overflow-hidden bg-transparent pt-16">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] opacity-40"
          style={{ background: "radial-gradient(700px circle at 50% 0%, color-mix(in oklab, var(--brand) 35%, transparent), transparent 70%)" }} />
        <div className="container-x relative pb-20 pt-20 text-center">
          <span className="eyebrow">{t.eyebrow}</span>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl"><span className="text-gradient neon-text">{t.title}</span></h1>
          <p className="section-sub mx-auto max-w-2xl">{t.subtitle}</p>
          <p className="mt-3 text-sm font-semibold text-brand">{fill(t.trial, { days: catalog.trial_days })}</p>
          <div className="mt-12 text-left"><PricingTable catalog={catalog} locale={locale} t={t} /></div>
        </div>
      </section>

      <section className="section !pt-8">
        <div className="container-x">
          <h2 className="section-title text-center">{t.compare}</h2>
          <div className="card reveal mt-10 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-[var(--tint)]">
                <tr>
                  <th className="px-6 py-4 font-semibold text-slate-500">{t.feature}</th>
                  {catalog.plans.map((p) => <th key={p.code} className="px-6 py-4 text-center text-base font-bold">{pick(p, "name", locale)}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {catalog.comparison.map((row) => (
                  <tr key={row.service} className="transition hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium">{pick(row, "name", locale)}</td>
                    {catalog.plans.map((p) => (
                      <td key={p.code} className="px-6 py-3.5 text-center">
                        {row.plans[p.code]
                          ? <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-soft text-brand"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                          : <Minus className="mx-auto h-4 w-4 text-slate-300" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-x grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">{t.addons}</h2>
            <p className="mt-2 text-slate-600">{t.addonsSub}</p>
            <div className="mt-6 space-y-3">
              {addons.map((s) => (
                <div key={s.code} className="card card-hover reveal flex items-center gap-4 p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-2-soft text-brand-2"><Icon name={s.icon} className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1"><p className="font-semibold">{pick(s, "name", locale)}</p><p className="truncate text-sm text-slate-500">{pick(s, "description", locale)}</p></div>
                  <p className="shrink-0 text-right font-bold">{formatMoney(s.monthly_price, s.currency, locale)}<span className="block text-xs font-normal text-slate-500">{t.perMonth}</span></p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-bold">{t.expert}</h2>
            <p className="mt-2 flex items-center gap-2 text-slate-600"><ShieldCheck className="h-4 w-4 text-brand" />{t.review}</p>
            <div className="mt-6 space-y-3">
              {expert.map((s) => (
                <div key={s.code} className="card card-hover reveal flex items-center gap-4 p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"><Icon name={s.icon} className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1"><p className="font-semibold">{pick(s, "name", locale)}</p><p className="truncate text-sm text-slate-500">{pick(s, "description", locale)}</p></div>
                  <p className="shrink-0 text-right font-bold"><span className="block text-xs font-normal text-slate-500">{t.from}</span>{formatMoney(s.monthly_price, s.currency, locale)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div><span className="eyebrow">{m.faq.eyebrow}</span><h2 className="section-title mt-4">{m.faq.title}</h2></div>
          <Faq items={m.faq.items} />
        </div>
      </section>
    </>
  );
}
