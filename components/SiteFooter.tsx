import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/Logo";
import type { Messages } from "@/lib/i18n";

export function SiteFooter({ locale, t }: { locale: string; t: Messages }) {
  const f = t.footer;
  const cols = [
    { title: f.product, links: [[t.nav.features, `/${locale}/features`], [t.nav.services, `/${locale}/services`], [t.nav.how, `/${locale}/how-it-works`], [t.nav.pricing, `/${locale}/pricing`], [t.nav.faq, `/${locale}/faq`]] },
    { title: f.company, links: [[f.links.about, `/${locale}/about`], [f.links.contact, `/${locale}/contact`], [f.links.help, `/${locale}/help`]] },
    { title: f.legal, links: [[f.links.terms, `/${locale}/terms`], [f.links.privacy, `/${locale}/privacy`], [f.links.refunds, `/${locale}/refunds`], [f.links.aup, `/${locale}/acceptable-use`]] },
  ];
  return (
    <footer className="relative border-t border-[var(--line)] bg-[var(--chrome)] text-slate-500 backdrop-blur-xl">
      <div className="container-x grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-5 max-w-sm text-sm leading-relaxed">{f.about}</p>
          <ul className="mt-6 space-y-2.5 text-sm">
            <li className="flex items-center gap-2.5"><MapPin className="h-4 w-4 text-slate-500" />Dhaka, Bangladesh</li>
            <li className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-slate-500" />hello@clickmarketingtools.com</li>
            <li className="flex items-center gap-2.5"><Phone className="h-4 w-4 text-slate-500" />+880 1XXX-XXXXXX</li>
          </ul>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h4 className="text-sm font-semibold text-white">{c.title}</h4>
            <ul className="mt-4 space-y-3 text-sm">
              {c.links.map(([label, href]) => <li key={label}><Link href={href} className="transition hover:text-ink">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-[var(--line)]">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-6 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} {t.brand}. {f.rights}</p>
          <p>{f.made} 🇧🇩</p>
        </div>
      </div>
    </footer>
  );
}
