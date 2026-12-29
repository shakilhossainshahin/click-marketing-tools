import { api } from "@/lib/api";
import { getMessages } from "@/lib/i18n";
import { fill } from "@/lib/t";

// Reads live data from the API, so render per request (never at build time).
export const dynamic = "force-dynamic";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "clickmarketingtools.com";

/** Tenant portal entry (white-labelled). Tenant is resolved on the server from the slug, never from the client. */
export default async function Portal({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await api.resolveTenant(`${slug}.${ROOT}`);
  const tenant = res.tenant;
  const t = getMessages(tenant?.locale_default ?? "bn").portal;

  if (!tenant) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-2xl font-bold">{t.notFound}</h1>
        <p className="text-slate-600">{t.notFoundBody}</p>
        <a href={`https://${ROOT}/bn/pricing`} className="rounded-lg bg-brand px-5 py-2.5 text-white">{t.register}</a>
      </main>
    );
  }
  const style = { "--brand-primary": tenant.brand_primary, "--brand-secondary": tenant.brand_secondary } as React.CSSProperties;
  const initials = tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <main style={style} className="min-h-screen bg-slate-50">
      <header className="flex items-center gap-3 bg-brand-dark px-6 py-4 text-white">
        {tenant.logo_url
          ? <img src={tenant.logo_url} alt="" className="h-9 w-9 rounded-lg" />
          : <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand font-bold">{initials}</span>}
        <span className="font-semibold">{tenant.name}</span>
      </header>
      <section className="mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-2xl font-bold">{fill(t.welcome, { name: tenant.name })}</h1>
        <p className="mt-3 text-slate-600">{t.soon}</p>
      </section>
    </main>
  );
}
