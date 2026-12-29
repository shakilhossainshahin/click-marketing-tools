import { notFound } from "next/navigation";
import { PAGES } from "@/lib/pages";

export function generateStaticParams() { return Object.keys(PAGES).flatMap((page) => ["bn", "en"].map((locale) => ({ locale, page }))); }

export default async function ContentPage({ params }: { params: Promise<{ locale: string; page: string }> }) {
  const { locale, page } = await params;
  const c = PAGES[page]?.[locale === "en" ? "en" : "bn"];
  if (!c) notFound();
  return (
    <section className="section">
      <div className="container-x max-w-3xl">
        <span className="eyebrow">Click Marketing Tools</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl"><span className="text-gradient neon-text">{c.title}</span></h1>
        <p className="section-sub">{c.intro}</p>
        <div className="mt-10 space-y-4">
          {c.sections.map((s) => <div key={s.h} className="card reveal p-6"><h2 className="text-lg font-bold">{s.h}</h2><p className="mt-2 leading-relaxed text-slate-600">{s.p}</p></div>)}
        </div>
      </div>
    </section>
  );
}
