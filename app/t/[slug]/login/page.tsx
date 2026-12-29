import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { getAuthText } from "@/lib/authText";
import { getMessages } from "@/lib/i18n";
import { getMember, getTenant, portalBase } from "@/lib/portal";
import { fill } from "@/lib/t";
import { themeVars } from "@/lib/theme";

export const dynamic = "force-dynamic";

/** Agency portal home = branded sign-in. Signed-in members go straight to their dashboard. */
export default async function PortalLogin({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getTenant(slug);
  if (!tenant) return <TenantNotFound slug={slug} />;
  const base = await portalBase(slug);
  const { role } = await getMember(tenant.id);
  if (role) redirect(`${base}/dashboard`);
  const locale = tenant.locale_default;
  const t = getAuthText(locale);
  const p = getMessages(locale).portal;
  const initials = tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div lang={locale} style={themeVars({ brand: tenant.brand_primary, brand2: tenant.brand_secondary })}>
      <AuthShell title={fill(p.welcome, { name: tenant.name })} sub={p.sub} perks={p.features.map(([a, b]) => `${a} — ${b}`)} home={base || "/"}
        brand={{ name: tenant.name, initials, logo: tenant.logo_url }}>
        <LoginForm t={t} slug={slug} base={base}
          footer={tenant.allow_client_signup ? <p className="text-center text-sm text-slate-600">{t.newHere} <Link href={`${base}/signup`} className="font-semibold text-brand">{t.portalSignup}</Link></p> : null} />
        <p className="mt-10 text-center text-xs text-slate-400">{p.poweredBy}</p>
      </AuthShell>
    </div>
  );
}
