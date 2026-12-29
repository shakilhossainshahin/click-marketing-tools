import { ArrowLeft, FileSearch, Lock, Upload, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { getMessages } from "@/lib/i18n";
import { fill } from "@/lib/t";
import { themeVars } from "@/lib/theme";

// Reads live data from the API, so render per request (never at build time).
export const dynamic = "force-dynamic";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "clickmarketingtools.com";
const FEATURE_ICONS = [FileSearch, Upload, Wallet];

/** Agency portal entry. Fully white-labelled: name, logo and colours come from the tenant record. */
export default async function Portal({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await api.resolveTenant(`${slug}.${ROOT}`);
  const tenant = res.tenant;
  const locale = tenant?.locale_default ?? "bn";
  const t = getMessages(locale).portal;

  if (!tenant) {
    return (
      <main lang={locale} className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 p-6">
        <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: "radial-gradient(600px circle at 50% 20%, color-mix(in oklab, var(--brand) 25%, transparent), transparent 70%)" }} />
        <div className="card relative max-w-md p-10 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-soft text-3xl">🔍</span>
          <h1 className="mt-6 text-2xl font-bold">{t.notFound}</h1>
          <p className="mt-3 text-slate-600">{t.notFoundBody}</p>
          <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2 font-mono text-sm text-slate-500">{slug}.{ROOT}</p>
          <div className="mt-8 flex flex-col gap-3">
            <a href={`https://${ROOT}/${locale}/pricing`} className="btn-primary">{t.register}</a>
            <a href={`https://${ROOT}/${locale}`} className="btn-ghost"><ArrowLeft className="h-4 w-4" />{t.home}</a>
          </div>
        </div>
      </main>
    );
  }

  const initials = tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <main lang={locale} style={themeVars({ brand: tenant.brand_primary, brand2: tenant.brand_secondary })} className="min-h-screen bg-slate-50">
      <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
        <section className="relative flex flex-col justify-between overflow-hidden p-8 text-white sm:p-12" style={{ backgroundImage: "linear-gradient(140deg,var(--brand),var(--brand-2))" }}>
          <div className="grid-bg pointer-events-none absolute inset-0" />
          <header className="relative flex items-center gap-3">
            {tenant.logo_url
              ? <img src={tenant.logo_url} alt={tenant.name} className="h-11 w-11 rounded-xl bg-white object-contain p-1" />
              : <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 font-bold backdrop-blur">{initials}</span>}
            <span className="text-lg font-bold">{tenant.name}</span>
          </header>
          <div className="relative my-16 max-w-lg">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">{fill(t.welcome, { name: tenant.name })}</h1>
            <p className="mt-5 text-lg text-white/85">{t.sub}</p>
            <ul className="mt-10 space-y-4">
              {t.features.map(([title, body], i) => {
                const I = FEATURE_ICONS[i];
                return (
                  <li key={title} className="flex items-start gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur"><I className="h-5 w-5" /></span>
                    <div><p className="font-semibold">{title}</p><p className="text-sm text-white/75">{body}</p></div>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="relative text-xs text-white/60">{t.poweredBy}</p>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-sm">
            <h2 className="text-2xl font-bold">{t.login}</h2>
            <form className="mt-8 space-y-4">
              <label className="block text-sm font-medium">{t.email}
                <input disabled className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-brand focus:ring-4 focus:ring-[color-mix(in_oklab,var(--brand)_15%,transparent)]" />
              </label>
              <label className="block text-sm font-medium">{t.password}
                <input disabled type="password" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none" />
              </label>
              <div className="text-right text-sm"><span className="font-medium text-brand">{t.forgot}</span></div>
              <button type="button" disabled className="btn-primary w-full !py-3.5 opacity-90"><Lock className="h-4 w-4" />{t.signin}</button>
              <p className="rounded-xl bg-brand-soft px-4 py-3 text-center text-sm text-brand">{t.soon}</p>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
