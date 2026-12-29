import { ArrowRight, BadgeCheck, CheckCircle2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { BrandPlayground } from "@/components/BrandPlayground";
import { Faq } from "@/components/Faq";
import { Icon } from "@/components/Icon";
import { AgentsMockup, ChatMockup, DashboardMockup } from "@/components/Mockups";
import { PricingTable } from "@/components/PricingTable";
import { api } from "@/lib/api";
import { getMessages, pick } from "@/lib/i18n";
import { fill } from "@/lib/t";

// Reads live data from the API, so render per request (never at build time).
export const dynamic = "force-dynamic";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getMessages(locale);
  const catalog = await api.catalog();
  const planName = Object.fromEntries(catalog.plans.map((p) => [p.code, pick(p, "name", locale)]));
  const modules = catalog.services.filter((s) => s.category !== "expert_service");
  const expert = catalog.services.filter((s) => s.category === "expert_service");
  const [white, ai, b2b] = t.spotlight;

  return (
    <>
      {/* HERO */}
      <section className="relative -mt-16 overflow-hidden bg-ink pt-16 text-white">
        <div className="glow pointer-events-none absolute inset-0 opacity-60" />
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="container-x relative grid items-center gap-14 py-20 lg:grid-cols-[1.05fr_1fr] lg:py-28">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{t.hero.badge}
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-5xl lg:text-[3.6rem]">
              {t.hero.title1}<br /><span className="bg-gradient-to-r from-sky-300 via-indigo-300 to-fuchsia-300 bg-clip-text text-transparent">{t.hero.title2}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">{t.hero.subtitle}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={`/${locale}/register`} className="btn-primary !px-6 !py-3.5 text-base">{t.hero.cta}<ArrowRight className="h-4 w-4" /></Link>
              <Link href={`/${locale}/pricing`} className="btn-light !px-6 !py-3.5 text-base">{t.hero.secondary}</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
              {t.hero.points.map((p) => <li key={p} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400" />{fill(p, { days: catalog.trial_days })}</li>)}
            </ul>
          </div>
          <div className="animate-fade-up [animation-delay:150ms] lg:pl-6"><DashboardMockup m={t.mock} /></div>
        </div>
        <div className="relative border-t border-white/10 bg-white/[0.03]">
          <div className="container-x flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-6 text-sm text-slate-400">
            <span className="font-medium text-slate-300">{t.destinations}</span>
            {t.countries.map((c) => <span key={c} className="flex items-center gap-2"><span className="h-1 w-1 rounded-full bg-slate-500" />{c}</span>)}
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="container-x relative z-10 -mt-px py-14">
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {t.stats.map(([n, l]) => (
            <div key={l} className="text-center">
              <p className="text-gradient text-4xl font-extrabold">{n}</p>
              <p className="mt-2 text-sm text-slate-500">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MODULES (from database) */}
      <section id="features" className="section scroll-mt-20 bg-slate-50">
        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow">{t.features.eyebrow}</span>
            <h2 className="section-title mt-4">{t.features.title}</h2>
            <p className="section-sub">{t.features.sub}</p>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {modules.map((s) => {
              const plans = s.included_in_plans.map((c) => planName[c]).filter(Boolean);
              return (
                <div key={s.code} className="card card-hover group p-6">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand transition group-hover:scale-110">
                    <Icon name={s.icon} className="h-6 w-6" />
                  </span>
                  <h3 className="mt-5 font-bold">{pick(s, "name", locale)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{pick(s, "description", locale)}</p>
                  <p className="mt-4 text-xs font-semibold text-slate-400">
                    {s.category === "addon" ? <span className="rounded-full bg-brand-2-soft px-2.5 py-1 text-brand-2">{t.features.addon}{plans.length ? ` · ${fill(t.features.included, { plans: plans.join(", ") })}` : ""}</span>
                      : fill(t.features.included, { plans: plans.join(", ") })}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SPOTLIGHTS */}
      <section className="section">
        <div className="container-x space-y-28">
          {[{ s: white, visual: <BrandPlayground label={white.tryColours ?? ""} agency="Sylhet Visa Point" /> },
            { s: ai, visual: <ChatMockup chat={ai.chat ?? []} title={t.mock.ai} /> },
            { s: b2b, visual: <AgentsMockup agents={b2b.agents ?? []} /> }].map(({ s, visual }, i) => (
            <div key={s.title} className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
              <div className={i % 2 ? "lg:order-2" : ""}>
                <span className="eyebrow">{s.eyebrow}</span>
                <h2 className="section-title mt-4">{s.title}</h2>
                <p className="section-sub">{s.body}</p>
                <ul className="mt-7 space-y-3.5">
                  {s.points.map((p) => <li key={p} className="flex items-center gap-3 font-medium"><BadgeCheck className="h-5 w-5 text-brand" />{p}</li>)}
                </ul>
              </div>
              <div className={`relative ${i % 2 ? "lg:order-1" : ""}`}>
                <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-slate-100 to-white" />
                {visual}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="section scroll-mt-20 bg-slate-50">
        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow">{t.how.eyebrow}</span>
            <h2 className="section-title mt-4">{t.how.title}</h2>
          </div>
          <ol className="relative mt-14 grid gap-6 md:grid-cols-4">
            <div className="absolute left-0 right-0 top-7 hidden h-0.5 bg-gradient-to-r from-transparent via-slate-200 to-transparent md:block" />
            {t.how.steps.map(([title, body], i) => (
              <li key={title} className="relative text-center">
                <span className="ring-brand-soft relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-extrabold text-white"
                  style={{ backgroundImage: "linear-gradient(135deg,var(--brand),var(--brand-2))" }}>{i + 1}</span>
                <h3 className="mt-5 font-bold">{title}</h3>
                <p className="mx-auto mt-2 max-w-[15rem] text-sm text-slate-600">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* EXPERT SERVICES (from database) */}
      <section className="section relative overflow-hidden bg-ink text-white">
        <div className="glow pointer-events-none absolute inset-0 opacity-30" />
        <div className="container-x relative">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-200"><ShieldCheck className="h-3.5 w-3.5" />{t.features.reviewed}</span>
            <h2 className="section-title mt-4">{t.features.expertTitle}</h2>
            <p className="mt-4 text-lg text-slate-300">{t.features.expertSub}</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {expert.map((s) => (
              <div key={s.code} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition hover:-translate-y-1 hover:bg-white/[0.08]">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-sky-200"><Icon name={s.icon} className="h-5 w-5" /></span>
                <h3 className="mt-5 font-bold">{pick(s, "name", locale)}</h3>
                <p className="mt-2 text-sm text-slate-400">{pick(s, "description", locale)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING (from database) */}
      <section id="pricing" className="section scroll-mt-20">
        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow">{t.pricing.eyebrow}</span>
            <h2 className="section-title mt-4">{t.pricing.title}</h2>
            <p className="section-sub">{fill(t.pricing.trial, { days: catalog.trial_days })}</p>
          </div>
          <div className="mt-12"><PricingTable catalog={catalog} locale={locale} t={t.pricing} /></div>
          <p className="mt-10 text-center"><Link href={`/${locale}/pricing`} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">{t.pricing.seeAll}<ArrowRight className="h-4 w-4" /></Link></p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="section scroll-mt-20 bg-slate-50">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <span className="eyebrow">{t.faq.eyebrow}</span>
            <h2 className="section-title mt-4">{t.faq.title}</h2>
          </div>
          <Faq items={t.faq.items} />
        </div>
      </section>

      {/* CTA */}
      <section className="container-x py-20">
        <div className="relative overflow-hidden rounded-[2rem] px-8 py-16 text-center text-white sm:px-16" style={{ backgroundImage: "linear-gradient(135deg,var(--brand),var(--brand-2))" }}>
          <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.cta.title}</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/85">{t.cta.sub}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href={`/${locale}/register`} className="btn bg-white !px-7 !py-3.5 text-base text-ink shadow-xl hover:-translate-y-0.5">{t.cta.button}<ArrowRight className="h-4 w-4" /></Link>
              <Link href={`/${locale}#faq`} className="btn-light !px-7 !py-3.5 text-base">{t.cta.talk}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
