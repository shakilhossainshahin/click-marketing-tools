import Link from "next/link";
import { AcceptInvite } from "@/components/auth/AcceptInvite";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { PortalSignupForm } from "@/components/auth/PortalSignupForm";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { getAuthText } from "@/lib/authText";
import { getMember, getTenant, portalBase } from "@/lib/portal";
import { themeVars } from "@/lib/theme";

export const dynamic = "force-dynamic";

export default async function Invite({ params, searchParams }: { params: Promise<{ slug: string; token: string }>; searchParams: Promise<{ new?: string }> }) {
  const { slug, token } = await params; const sp = await searchParams;
  const tenant = await getTenant(slug);
  if (!tenant) return <TenantNotFound slug={slug} />;
  const base = await portalBase(slug);
  const { sb, user } = await getMember(tenant.id);
  const { data } = await sb.rpc("invitation_info", { p_token: token });
  const info = data?.[0] as { tenant_name: string; role: string; email: string | null; valid: boolean } | undefined;
  const locale = tenant.locale_default; const bn = locale === "bn"; const t = getAuthText(locale);
  const initials = tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const title = bn ? `${tenant.name}-এর টিমে যোগ দিন` : `Join ${tenant.name}'s team`;
  const sub = !info?.valid ? (bn ? "এই ইনভাইট লিংকের মেয়াদ শেষ বা ব্যবহার হয়ে গেছে।" : "This invite link has expired or was already used.")
    : (bn ? `রোল: ${info.role} · ${info.email ?? ""}` : `Role: ${info.role} · ${info.email ?? ""}`);
  const inviteUrl = `${base}/invite/${token}`;
  return (
    <div lang={locale} style={themeVars({ brand: tenant.brand_primary, brand2: tenant.brand_secondary })}>
      <AuthShell title={title} sub={sub} perks={[]} home={base || "/"} brand={{ name: tenant.name, initials, logo: tenant.logo_url }}>
        {!info?.valid ? <Link href={base || "/"} className="btn-ghost w-full">{t.loginLink}</Link>
          : user ? <AcceptInvite token={token} base={base} bn={bn} />
          : sp.new ? <><PortalSignupForm t={t} slug={slug} base={base} locale={locale} redirectTo={inviteUrl} /><p className="mt-4 text-center text-sm text-slate-500"><Link href={inviteUrl} className="font-semibold text-brand">{t.haveAccount} {t.loginLink}</Link></p></>
          : <LoginForm t={t} slug={slug} base={base} redirectTo={inviteUrl} footer={<p className="text-center text-sm text-slate-500">{t.noAccount} <Link href={`${inviteUrl}?new=1`} className="font-semibold text-brand">{t.portalSignup}</Link></p>} />}
      </AuthShell>
    </div>
  );
}
