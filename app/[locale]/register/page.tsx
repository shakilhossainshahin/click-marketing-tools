import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getAuthText } from "@/lib/authText";

export const metadata = { title: "Register" };

export default async function Register({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getAuthText(locale);
  return (
    <AuthShell title={t.registerTitle} sub={t.registerSub} perks={t.perks} home={`/${locale}`}>
      <RegisterForm locale={locale} t={t} />
      <p className="sr-only"><Link href={`/${locale}/login`}>{t.loginLink}</Link></p>
    </AuthShell>
  );
}
