import { notFound } from "next/navigation";
import { VisaCheck } from "@/components/visa/VisaCheck";
import { getTenant } from "@/lib/portal";
import { themeVars } from "@/lib/theme";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

/** The visa check inside an iframe on any external website (see /embed/visa-check.js). Branded with the agency's colours. */
export default async function EmbedVisaCheck({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { slug } = await params;
  const { lang } = await searchParams;
  const t = await getTenant(slug);
  if (!t) notFound();
  const bn = (lang || t.locale_default) !== "en";
  return (
    <div lang={bn ? "bn" : "en"} style={themeVars({ brand: t.brand_primary, brand2: t.brand_secondary })} className="p-2 sm:p-3">
      <VisaCheck slug={slug} bn={bn} mode="public" embed />
      <p className="mt-2 text-center text-[10px] text-slate-500">{t.name} · Click Marketing Tools</p>
    </div>
  );
}
