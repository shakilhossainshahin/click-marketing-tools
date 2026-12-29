import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { getAuthText } from "@/lib/authText";

export const metadata = { title: "Sign in" };

export default async function Login({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getAuthText(locale);
  return (
    <AuthShell title={t.loginTitle} sub={t.loginSub} perks={t.perks} home={`/${locale}`}>
      <LoginForm t={t} footer={<p className="text-center text-sm text-slate-600">{t.noAccount} <Link href={`/${locale}/register`} className="font-semibold text-brand">{t.registerLink}</Link></p>} />
    </AuthShell>
  );
}
