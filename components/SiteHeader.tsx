"use client";
import Link from "next/link";
import { Globe, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SITE_PAGES } from "@/lib/sitePages";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import type { Messages } from "@/lib/i18n";

export function SiteHeader({ locale, t }: { locale: string; t: Messages }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const other = locale === "bn" ? "en" : "bn";
  const path = usePathname();
  const links = SITE_PAGES.map((p) => ({ href: `/${locale}/${p.slug}`, label: (locale === "en" ? p.en : p.bn).nav }));
  const isOn = (href: string) => path === href || path.startsWith(href + "/");
  return (
    <header className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? "border-b border-[var(--line)] bg-[var(--chrome)] shadow-[0_10px_40px_-20px_rgba(0,0,0,.9)] backdrop-blur-2xl backdrop-saturate-150" : "bg-transparent"}`}>
      <div className="container-x flex h-16 items-center justify-between gap-6">
        <Link href={`/${locale}`} aria-label={t.brand}><Logo /></Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 xl:gap-8 lg:flex">
          {links.map((l) => <Link key={l.href} href={l.href} className={`relative transition hover:text-ink ${isOn(l.href) ? "text-ink after:absolute after:-bottom-2 after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-brand after:shadow-[0_0_10px_var(--brand)]" : ""}`}>{l.label}</Link>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          <Link href={`/${other}`} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
            <Globe className="h-4 w-4" />{t.nav.switch}
          </Link>
          <Link href={`/${locale}/login`} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">{t.nav.login}</Link>
          <Link href={`/${locale}/register`} className="btn-primary !py-2.5">{t.nav.start}</Link>
        </div>
        <div className="flex items-center gap-1 lg:hidden"><ThemeToggle />
        <button className="rounded-lg p-2" aria-label={t.nav.menu} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button></div>
      </div>
      {open && (
        <div className="border-t border-[var(--line)] bg-[var(--panel)] px-5 pb-6 pt-2 backdrop-blur-2xl lg:hidden">
          <nav className="flex flex-col">
            {links.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className={`border-b border-slate-100 py-3.5 font-medium ${isOn(l.href) ? "text-brand" : ""}`}>{l.label}</Link>)}
          </nav>
          <div className="mt-5 flex flex-col gap-3">
            <Link href={`/${locale}/register`} className="btn-primary">{t.nav.start}</Link>
            <div className="flex gap-3">
              <Link href={`/${locale}/login`} className="btn-ghost flex-1">{t.nav.login}</Link>
              <Link href={`/${other}`} className="btn-ghost flex-1"><Globe className="h-4 w-4" />{t.nav.switch}</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
