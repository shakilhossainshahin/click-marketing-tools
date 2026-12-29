import Link from "next/link";
import type { Messages } from "@/lib/i18n";

export function SiteHeader({ locale, t }: { locale: string; t: Messages }) {
  const other = locale === "bn" ? "en" : "bn";
  return (
    <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href={`/${locale}`} className="text-lg font-bold text-brand">{t.brand}</Link>
        <nav className="hidden gap-6 text-sm md:flex">
          <Link href={`/${locale}#features`}>{t.nav.features}</Link>
          <Link href={`/${locale}#how`}>{t.nav.how}</Link>
          <Link href={`/${locale}/pricing`}>{t.nav.pricing}</Link>
        </nav>
        <div className="flex items-center gap-3 text-sm">
          <Link href={`/${other}`} className="text-slate-500 hover:text-slate-900">{t.nav.switch}</Link>
          <Link href={`/${locale}/pricing`} className="rounded-lg bg-brand px-4 py-2 font-medium text-white">{t.nav.start}</Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ t }: { t: Messages }) {
  return (
    <footer className="border-t border-slate-100 py-10 text-center text-sm text-slate-500">
      <p>{t.footer.legal}</p>
      <p className="mt-2">© {new Date().getFullYear()} {t.brand}. {t.footer.rights}</p>
    </footer>
  );
}
