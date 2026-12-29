import { ArrowRight, Link2 as Facebook, Mail, MapPin, MessageCircle, Phone, Quote } from "lucide-react";
import Link from "next/link";
import { Marquee } from "@/components/fx/Marquee";
import { Icon } from "@/components/Icon";
import { SiteLeadForm } from "@/components/site/SiteLeadForm";
import { themeVars } from "@/lib/theme";

export type Site = {
  headline_bn: string; headline_en: string; tagline_bn: string; tagline_en: string; about_bn: string; about_en: string;
  services: { title_bn: string; title_en: string; body_bn: string; body_en: string; icon?: string }[]; countries: string[];
  stats: { value: string; label_bn: string; label_en: string }[]; testimonials: { name: string; text: string }[];
  whatsapp: string | null; phone: string | null; email: string | null; address: string | null; facebook_url: string | null;
  sections: Record<string, boolean>; published?: boolean;
  tenant: { name: string; slug: string; logo_url: string | null; brand_primary: string; brand_secondary: string; locale_default: string };
};

/** The agency's own public website, generated from what they fill in on the dashboard. */
export function SiteView({ site, base, preview = false }: { site: Site; base: string; preview?: boolean }) {
  const bn = site.tenant.locale_default !== "en"; const L = (b: string, e: string) => (bn ? b || e : e || b);
  const on = (k: string) => site.sections?.[k] !== false;
  const initials = site.tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const wa = site.whatsapp ? `https://wa.me/${site.whatsapp.replace(/\D/g, "")}` : null;
  return (
    <div lang={bn ? "bn" : "en"} style={themeVars({ brand: site.tenant.brand_primary, brand2: site.tenant.brand_secondary })} className="min-h-dvh">
      {preview && <div className="sticky top-0 z-50 bg-brand py-2 text-center text-sm font-semibold text-[#1a0b02]">{bn ? "প্রিভিউ — এখনো প্রকাশিত হয়নি" : "Preview — not published yet"}</div>}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#08070c]/60 backdrop-blur-2xl">
        <div className="container-x flex h-16 items-center justify-between gap-4">
          <span className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {site.tenant.logo_url ? <img src={site.tenant.logo_url} alt="" className="h-9 w-9 rounded-xl object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-[#1a0b02]" style={{ backgroundImage: "linear-gradient(135deg,var(--brand-2),var(--brand))" }}>{initials}</span>}
            <span className="truncate font-extrabold">{site.tenant.name}</span>
          </span>
          <nav className="hidden gap-7 text-sm text-slate-600 md:flex">
            {on("services") && <a href="#services">{bn ? "সার্ভিস" : "Services"}</a>}{on("about") && <a href="#about">{bn ? "আমাদের কথা" : "About"}</a>}<a href="#contact">{bn ? "যোগাযোগ" : "Contact"}</a>
          </nav>
          <Link href={`${base}/login`} className="btn-ghost !py-2 text-sm">{bn ? "ক্লায়েন্ট লগইন" : "Client login"}</Link>
        </div>
      </header>
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="container-x relative py-20 text-center sm:py-28">
          <h1 className="mx-auto max-w-4xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl"><span className="text-gradient neon-text">{L(site.headline_bn, site.headline_en)}</span></h1>
          <p className="section-sub mx-auto max-w-2xl">{L(site.tagline_bn, site.tagline_en)}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href="#contact" className="btn-primary !px-7 !py-3.5 text-base">{bn ? "ফ্রি পরামর্শ" : "Free consultation"}<ArrowRight className="h-4 w-4" /></a>
            {wa && <a href={wa} className="btn-ghost !px-7 !py-3.5 text-base"><MessageCircle className="h-4 w-4" />WhatsApp</a>}
          </div>
        </div>
        {on("countries") && site.countries.length > 0 && <div className="border-y border-white/10 bg-white/[0.02] py-4"><div className="container-x"><Marquee items={site.countries} /></div></div>}
      </section>
      {on("stats") && site.stats.length > 0 && (
        <section className="container-x py-12"><div className="card reveal grid grid-cols-2 gap-6 p-6 sm:grid-cols-3 lg:grid-cols-4">
          {site.stats.map((s, i) => <div key={i} className="text-center"><p className="text-gradient text-4xl font-extrabold">{s.value}</p><p className="mt-1 text-sm text-slate-500">{L(s.label_bn, s.label_en)}</p></div>)}
        </div></section>
      )}
      {on("services") && (
        <section id="services" className="section"><div className="container-x">
          <h2 className="section-title text-center">{bn ? "আমাদের সার্ভিস" : "Our services"}</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {site.services.map((s, i) => (
              <div key={i} className="card card-hover reveal p-6"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand shadow-[0_0_24px_-6px_var(--brand)]"><Icon name={s.icon} className="h-6 w-6" /></span>
                <h3 className="mt-5 font-bold">{L(s.title_bn, s.title_en)}</h3><p className="mt-2 text-sm text-slate-600">{L(s.body_bn, s.body_en)}</p></div>
            ))}
          </div>
        </div></section>
      )}
      {on("about") && (L(site.about_bn, site.about_en)) && (
        <section id="about" className="section !pt-0"><div className="container-x max-w-3xl"><div className="card reveal p-8 text-center sm:p-12">
          <h2 className="section-title">{bn ? "আমাদের কথা" : "About us"}</h2><p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-slate-600">{L(site.about_bn, site.about_en)}</p></div></div></section>
      )}
      {on("testimonials") && site.testimonials.length > 0 && (
        <section className="section !pt-0"><div className="container-x grid gap-5 md:grid-cols-3">
          {site.testimonials.map((t, i) => <div key={i} className="card reveal p-6"><Quote className="h-6 w-6 text-brand" /><p className="mt-3 text-slate-700">{t.text}</p><p className="mt-4 text-sm font-bold">{t.name}</p></div>)}
        </div></section>
      )}
      <section id="contact" className="section !pt-0"><div className="container-x grid gap-8 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <h2 className="section-title">{bn ? "যোগাযোগ করুন" : "Get in touch"}</h2>
          <p className="section-sub">{bn ? "ফর্ম পূরণ করুন — আমাদের কাউন্সেলর আপনাকে কল করবে।" : "Fill in the form — a counsellor will call you."}</p>
          <ul className="mt-8 space-y-4 text-slate-600">
            {site.phone && <li className="flex items-center gap-3"><Phone className="h-5 w-5 text-brand" /><a href={`tel:${site.phone}`}>{site.phone}</a></li>}
            {site.email && <li className="flex items-center gap-3"><Mail className="h-5 w-5 text-brand" /><a href={`mailto:${site.email}`}>{site.email}</a></li>}
            {site.address && <li className="flex items-center gap-3"><MapPin className="h-5 w-5 text-brand" />{site.address}</li>}
            {site.facebook_url && <li className="flex items-center gap-3"><Facebook className="h-5 w-5 text-brand" /><a href={site.facebook_url}>Facebook</a></li>}
          </ul>
        </div>
        <SiteLeadForm slug={site.tenant.slug} bn={bn} countries={site.countries} />
      </div></section>
      <footer className="border-t border-white/10 py-8 text-center text-xs text-slate-500">© {new Date().getFullYear()} {site.tenant.name} · Powered by Click Marketing Tools</footer>
      {wa && <a href={wa} aria-label="WhatsApp" className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_30px_-4px_#10b981]"><MessageCircle className="h-7 w-7" /></a>}
    </div>
  );
}
