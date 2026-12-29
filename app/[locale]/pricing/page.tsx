import { PricingTable } from "@/components/PricingTable";
import { api } from "@/lib/api";
import { getMessages, pick } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { fill } from "@/lib/t";

// Reads live data from the API, so render per request (never at build time).
export const dynamic = "force-dynamic";

export default async function Pricing({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getMessages(locale).pricing;
  const catalog = await api.catalog();
  const addons = catalog.services.filter((s) => s.category === "addon");
  const expert = catalog.services.filter((s) => s.category === "expert_service");

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 text-center">
      <h1 className="text-3xl font-bold md:text-4xl">{t.title}</h1>
      <p className="mt-3 text-slate-600">{t.subtitle}</p>
      {catalog.trial_days > 0 && <p className="mt-2 text-sm font-medium text-brand">{fill(t.trial, { days: catalog.trial_days })}</p>}
      <PricingTable catalog={catalog} locale={locale} t={t} />

      <h2 className="mt-16 text-2xl font-bold">{t.compare}</h2>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b">
            <th className="py-3">{t.feature}</th>
            {catalog.plans.map((p) => <th key={p.code} className="py-3 text-center">{pick(p, "name", locale)}</th>)}
          </tr></thead>
          <tbody>
            {catalog.comparison.map((row) => (
              <tr key={row.service} className="border-b border-slate-100">
                <td className="py-2.5">{pick(row, "name", locale)}</td>
                {catalog.plans.map((p) => <td key={p.code} className="text-center">{row.plans[p.code] ? "✓" : "—"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-16 grid gap-10 text-left md:grid-cols-2">
        {[{ title: t.addons, items: addons, note: null }, { title: t.expert, items: expert, note: t.review }].map((g) => (
          <section key={g.title}>
            <h2 className="text-xl font-bold">{g.title}</h2>
            {g.note && <p className="text-sm text-slate-500">{g.note}</p>}
            <ul className="mt-4 divide-y divide-slate-100">
              {g.items.map((s) => (
                <li key={s.code} className="flex justify-between py-3">
                  <span>{pick(s, "name", locale)}</span>
                  <span className="font-medium">{formatMoney(s.monthly_price, s.currency, locale)}{t.perMonth}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
