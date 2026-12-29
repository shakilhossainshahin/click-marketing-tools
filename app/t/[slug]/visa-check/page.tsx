import { MessageSquareText } from "lucide-react";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { SiteView, type Site } from "@/components/site/SiteView";
import { VisaCheck } from "@/components/visa/VisaCheck";
import { VERDICT, VISA_TYPES, type Verdict } from "@/lib/visa";
import { VisaDesk, type VisaRow } from "@/components/visa/VisaDesk";
import { getPortal, portalBase, requirePortal, STAFF_ROLES } from "@/lib/portal";
import { themeVars } from "@/lib/theme";

export const dynamic = "force-dynamic";
type Mine = { id: string; destination_country: string; visa_type: string; score: number; verdict: Verdict; status: string; staff_note: string | null; created_at: string };

/**
 * One address, three views:
 *   agency staff  -> every check (portal, website, embeds, walk-ins) with review + convert to lead
 *   agency client -> run a check + their past checks with the agency's feedback
 *   visitor       -> the public check page on the agency website
 */
export default async function VisaCheckPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { sb, user, ctx: pc } = await getPortal(slug);
  if (!pc) return <TenantNotFound slug={slug} />;

  if (user && pc.role) {
    const ctx = await requirePortal(slug);
    if (!ctx) return <TenantNotFound slug={slug} />;
    const bn = ctx.locale === "bn";
    const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="visa-check">{c}</PortalShell>;
    if (STAFF_ROLES.includes(ctx.role)) {
      const { data } = await ctx.sb.from("visa_assessments").select("*").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }).limit(300);
      return shell(<div className="mx-auto max-w-6xl"><VisaDesk rows={(data ?? []) as VisaRow[]} tenantId={ctx.tenant.id} slug={slug} base={ctx.base} bn={bn} userId={ctx.user.id} /></div>);
    }
    const { data } = await ctx.sb.from("visa_assessments").select("id,destination_country,visa_type,score,verdict,status,staff_note,created_at")
      .eq("user_id", ctx.user.id).order("created_at", { ascending: false }).limit(20);
    const mine = (data ?? []) as Mine[];
    return shell(
      <div className="mx-auto max-w-3xl space-y-6">
        <VisaCheck slug={slug} bn={bn} mode="client" docsHref={`${ctx.base}/documents`} />
        {mine.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold">{bn ? "আমার আগের চেক" : "My previous checks"}</h2>
            {mine.map((m) => { const v = VERDICT[m.verdict] ?? VERDICT.possible; return (
              <div key={m.id} className="card p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold" style={{ color: v.color, boxShadow: `inset 0 0 0 2px ${v.color}` }}>{m.score}</span>
                  <div className="min-w-0 flex-1"><p className="truncate font-bold">{m.destination_country} · {VISA_TYPES.find((t) => t[0] === m.visa_type)?.[bn ? 1 : 2] ?? m.visa_type}</p>
                    <p className="text-xs" style={{ color: v.color }}>{bn ? v.bn : v.en}</p></div>
                  <span className="text-xs text-slate-500">{new Date(m.created_at).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short" })}</span>
                </div>
                {m.staff_note && <p className="mt-3 flex gap-2 rounded-2xl bg-brand-soft p-3 text-sm"><MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span><b>{bn ? "এজেন্সির মতামত: " : "Agency feedback: "}</b>{m.staff_note}</span></p>}
              </div>); })}
          </section>
        )}
      </div>);
  }

  // Public: the agency website's visa check page
  const base = await portalBase(slug);
  const bn = pc.tenant.locale_default !== "en";
  const { data: site } = await sb.rpc("site_public", { p_slug: slug });
  const form = <VisaCheck slug={slug} bn={bn} mode="public" />;
  if (site) return <SiteView site={site as Site} base={base} page="visa-check"><section className="section !pt-0"><div className="container-x max-w-3xl">{form}</div></section></SiteView>;
  return (
    <main lang={bn ? "bn" : "en"} style={themeVars({ brand: pc.tenant.brand_primary, brand2: pc.tenant.brand_secondary })} className="min-h-dvh px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <p className="text-center text-xl font-extrabold">{pc.tenant.name}</p>
        {form}
      </div>
    </main>
  );
}
