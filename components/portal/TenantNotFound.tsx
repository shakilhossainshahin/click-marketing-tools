import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getMessages } from "@/lib/i18n";
import { ROOT_DOMAIN } from "@/lib/supabase/config";

export function TenantNotFound({ slug }: { slug: string }) {
  const t = getMessages("bn").portal;
  return (
    <main lang="bn" className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-50 p-5">
      <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: "radial-gradient(600px circle at 50% 20%, color-mix(in oklab, var(--brand) 25%, transparent), transparent 70%)" }} />
      <div className="card relative w-full max-w-md p-8 text-center sm:p-10">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-soft text-3xl">🔍</span>
        <h1 className="mt-6 text-2xl font-bold">{t.notFound}</h1>
        <p className="mt-3 text-slate-600">{t.notFoundBody}</p>
        <p className="mt-4 break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-sm text-slate-500">{slug}.{ROOT_DOMAIN}</p>
        <div className="mt-8 flex flex-col gap-3">
          <Link href="/bn/register" className="btn-primary">{t.register}</Link>
          <Link href="/bn" className="btn-ghost"><ArrowLeft className="h-4 w-4" />{t.home}</Link>
        </div>
      </div>
    </main>
  );
}
