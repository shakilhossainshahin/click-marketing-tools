import { ArrowRight, BadgeCheck, CheckCircle2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { BrandPlayground } from "@/components/BrandPlayground";
import { CountUp } from "@/components/fx/CountUp";
import { Marquee } from "@/components/fx/Marquee";
import { Faq } from "@/components/Faq";
import { Icon } from "@/components/Icon";
import { AgentsMockup, ChatMockup, DashboardMockup } from "@/components/Mockups";
import { PricingTable } from "@/components/PricingTable";
import { getCatalog } from "@/lib/catalog";
import { getMessages, pick } from "@/lib/i18n";
import { fill } from "@/lib/t";

// Marketing sections, shared by the home page and the individual pages. Data comes from the catalogue API.
async function ctx(locale: string) {
  const t = getMessages(locale);
  const catalog = await getCatalog();
  const planName = Object.fromEntries(catalog.plans.map((p) => [p.code, pick(p, "name", locale)]));
  const modules = catalog.services.filter((s) => s.category !== "expert_service");
  const expert = catalog.services.filter((s) => s.category === "expert_service");
  const [white, ai, b2b] = t.spotlight;
  return { t, catalog, planName, modules, expert, white, ai, b2b };
}
void ArrowRight; void BadgeCheck; void CheckCircle2; void ShieldCheck; void BrandPlayground; void CountUp; void Marquee; void Faq; void Icon; void AgentsMockup; void ChatMockup; void DashboardMockup; void PricingTable; void fill; void Link;

export async function HomeHero({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section className="relative -mt-16 overflow-hidden pt-16">
        <div className="container-x relative grid items-center gap-14 py-20 lg:grid-cols-[1.05fr_1fr] lg:py-28">
          <div className="animate-fade-up">
            <span className="eyebrow">{t.hero.badge}</span>
            <h1 className="mt-6 text-[2.5rem] font-extrabold leading-[1.15] tracking-tight sm:text-5xl lg:text-[3.6rem]">
              {t.hero.title1}<br /><span className="text-gradient neon-text">{t.hero.title2}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">{t.hero.subtitle}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={`/${locale}/register`} className="btn-primary !px-6 !py-3.5 text-base">{t.hero.cta}<ArrowRight className="h-4 w-4" /></Link>
              <Link href={`/${locale}/pricing`} className="btn-light !px-6 !py-3.5 text-base">{t.hero.secondary}</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {t.hero.points.map((p) => <li key={p} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand" />{fill(p, { days: catalog.trial_days })}</li>)}
            </ul>
          </div>
          <div className="animate-fade-up [animation-delay:150ms] lg:pl-6"><div className="neon-ring rounded-2xl"><DashboardMockup m={t.mock} /></div></div>
        </div>
        <div className="relative border-y border-[var(--line)] bg-[var(--tint)] backdrop-blur-md">
          <div className="container-x flex flex-col items-center gap-3 py-5 md:flex-row md:gap-8">
            <span className="shrink-0 text-sm font-semibold text-slate-700">{t.destinations}</span>
            <div className="w-full min-w-0 flex-1"><Marquee items={t.countries} /></div>
          </div>
        </div>
      </section>
    </>
  );
}

export async function StatsBand({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section className="container-x relative z-10 -mt-px py-14">
        <div className="card reveal grid grid-cols-2 gap-6 p-6 sm:p-8 lg:grid-cols-4">
          {t.stats.map(([n, l]) => (
            <div key={l} className="text-center">
              <p className="text-gradient neon-text text-4xl font-extrabold sm:text-5xl"><CountUp value={n} /></p>
              <p className="mt-2 text-sm text-slate-500">{l}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export async function ModulesGrid({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section id="features" className="section scroll-mt-20">
        <div className="container-x">
          <div className="reveal mx-auto max-w-2xl text-center">
            <span className="eyebrow">{t.features.eyebrow}</span>
            <h2 className="section-title mt-4">{t.features.title}</h2>
            <p className="section-sub">{t.features.sub}</p>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {modules.map((s) => {
              const plans = s.included_in_plans.map((c) => planName[c]).filter(Boolean);
              return (
                <div key={s.code} className="card card-hover reveal group p-6">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand shadow-[0_0_24px_-6px_var(--brand)] transition group-hover:scale-110">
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
    </>
  );
}

export async function Spotlights({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section className="section">
        <div className="container-x space-y-28">
          {[{ s: white, visual: <BrandPlayground label={white.tryColours ?? ""} agency="Sylhet Visa Point" /> },
            { s: ai, visual: <ChatMockup chat={ai.chat ?? []} title={t.mock.ai} /> },
            { s: b2b, visual: <AgentsMockup agents={b2b.agents ?? []} /> }].map(({ s, visual }, i) => (
            <div key={s.title} className="reveal grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
              <div className={i % 2 ? "lg:order-2" : ""}>
                <span className="eyebrow">{s.eyebrow}</span>
                <h2 className="section-title mt-4">{s.title}</h2>
                <p className="section-sub">{s.body}</p>
                <ul className="mt-7 space-y-3.5">
                  {s.points.map((p) => <li key={p} className="flex items-center gap-3 font-medium"><BadgeCheck className="h-5 w-5 text-brand" />{p}</li>)}
                </ul>
              </div>
              <div className={`relative ${i % 2 ? "lg:order-1" : ""}`}>
                <div className="absolute -inset-10 -z-10 rounded-[3rem] opacity-60 blur-2xl" style={{ background: "radial-gradient(closest-side, color-mix(in oklab, var(--brand) 35%, transparent), transparent)" }} />
                {visual}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export async function HowSteps({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section id="how" className="section scroll-mt-20">
        <div className="container-x">
          <div className="reveal mx-auto max-w-2xl text-center">
            <span className="eyebrow">{t.how.eyebrow}</span>
            <h2 className="section-title mt-4">{t.how.title}</h2>
          </div>
          <ol className="relative mt-14 grid gap-6 md:grid-cols-4">
            <div className="divider-glow absolute left-0 right-0 top-[52px] hidden md:block" />
            {t.how.steps.map(([title, body], i) => (
              <li key={title} className="card reveal relative p-6 text-center">
                <span className="ring-brand-soft relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-extrabold text-white"
                  style={{ backgroundImage: "linear-gradient(135deg,var(--brand-2),var(--brand),var(--accent))", color: "#1a0b02" }}>{i + 1}</span>
                <h3 className="mt-5 font-bold">{title}</h3>
                <p className="mx-auto mt-2 max-w-[15rem] text-sm text-slate-600">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

export async function ExpertGrid({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section className="section relative overflow-hidden">
        <div className="glow pointer-events-none absolute inset-0 opacity-40" />
        <div className="container-x relative">
          <div className="max-w-2xl">
            <span className="eyebrow"><ShieldCheck className="h-3.5 w-3.5" />{t.features.reviewed}</span>
            <h2 className="section-title mt-4">{t.features.expertTitle}</h2>
            <p className="section-sub">{t.features.expertSub}</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {expert.map((s) => (
              <div key={s.code} className="card card-hover reveal p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand"><Icon name={s.icon} className="h-5 w-5" /></span>
                <h3 className="mt-5 font-bold">{pick(s, "name", locale)}</h3>
                <p className="mt-2 text-sm text-slate-500">{pick(s, "description", locale)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export async function PricingBlock({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section id="pricing" className="section scroll-mt-20">
        <div className="container-x">
          <div className="reveal mx-auto max-w-2xl text-center">
            <span className="eyebrow">{t.pricing.eyebrow}</span>
            <h2 className="section-title mt-4">{t.pricing.title}</h2>
            <p className="section-sub">{fill(t.pricing.trial, { days: catalog.trial_days })}</p>
          </div>
          <div className="mt-12"><PricingTable catalog={catalog} locale={locale} t={t.pricing} /></div>
          <p className="mt-10 text-center"><Link href={`/${locale}/pricing`} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">{t.pricing.seeAll}<ArrowRight className="h-4 w-4" /></Link></p>
        </div>
      </section>
    </>
  );
}

export async function FaqBlock({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section id="faq" className="section scroll-mt-20">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <span className="eyebrow">{t.faq.eyebrow}</span>
            <h2 className="section-title mt-4">{t.faq.title}</h2>
          </div>
          <Faq items={t.faq.items} />
        </div>
      </section>
    </>
  );
}

export async function CtaBanner({ locale, limit }: { locale: string; limit?: number }) {
  const { t, catalog, planName, white, ai, b2b, expert } = await ctx(locale);
  const modules = (await ctx(locale)).modules.slice(0, limit ?? 99);
  void t; void catalog; void planName; void white; void ai; void b2b; void expert; void modules;
  return (
    <>
      <section className="container-x py-20">
        <div className="card neon-ring reveal relative overflow-hidden !rounded-[2rem] px-6 py-16 text-center sm:px-16">
          <div className="glow pointer-events-none absolute inset-0 opacity-70" />
          <div className="relative">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl"><span className="text-gradient neon-text">{t.cta.title}</span></h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600">{t.cta.sub}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href={`/${locale}/register`} className="btn-primary !px-7 !py-3.5 text-base">{t.cta.button}<ArrowRight className="h-4 w-4" /></Link>
              <Link href={`/${locale}/contact`} className="btn-light !px-7 !py-3.5 text-base">{t.cta.talk}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
