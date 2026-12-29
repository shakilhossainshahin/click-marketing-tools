import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { PortalSignupForm } from "@/components/auth/PortalSignupForm";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { getAuthText } from "@/lib/authText";
import { getMessages } from "@/lib/i18n";
import { getTenant, portalBase } from "@/lib/portal";
import { themeVars } from "@/lib/theme";

export const dynamic = "force-dynamic";

export default async function PortalSignup({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getTenant(slug);
  if (!tenant || !tenant.allow_client_signup) return <TenantNotFound slug={slug} />;
  const base = await portalBase(slug);
  const locale = tenant.locale_default;
  const t = getAuthText(locale);
  const p = getMessages(locale).portal;
  const initials = tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div lang={locale} style={themeVars({ brand: tenant.brand_primary, brand2: tenant.brand_secondary })}>
      <AuthShell title={t.portalSignup} sub={t.portalSignupSub} perks={p.features.map(([a, b]) => `${a} — ${b}`)} home={base || "/"}
        brand={{ name: tenant.name, initials, logo: tenant.logo_url }}
        footer={<>{t.haveAccount} <Link href={base || "/"} className="font-semibold text-brand">{t.loginLink}</Link></>}>
        <PortalSignupForm t={t} slug={slug} base={base} locale={locale} />
      </AuthShell>
    </div>
  );
}
