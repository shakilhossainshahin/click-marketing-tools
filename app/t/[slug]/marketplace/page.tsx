import { CheckCircle2, Clock, Lock, ShieldCheck } from "lucide-react";
import { Checkout, type PayInfo } from "@/components/portal/Checkout";
import { Icon } from "@/components/Icon";
import { PortalShell } from "@/components/portal/PortalShell";
import { RequestServiceButton } from "@/components/portal/ServiceAction";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { getEntitlements } from "@/lib/entitlements";
import { formatMoney } from "@/lib/money";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";

/** Every service from the catalogue with its live state for this agency. */
export default async function Marketplace({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn"; const loc = bn ? "bn" : "en";
  const owner = ["tenant_owner", "tenant_admin"].includes(ctx.role);
  const [{ ent }, { data: services }, { data: pay }] = await Promise.all([
    getEntitlements(ctx.tenant.id),
    ctx.sb.from("services").select("code,name_bn,name_en,description_bn,description_en,category,monthly_price,icon,included_in_plans").eq("is_active", true).order("sort"),
    ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle(),
  ]);
  const groups = [["module", bn ? "মডিউল" : "Modules"], ["addon", bn ? "অ্যাড-অন" : "Add-ons"], ["expert_service", bn ? "এক্সপার্ট সার্ভিস" : "Expert services"]] as const;
  const state = (code: string, plans: string[]) => ent?.services.includes(code) ? (plans.includes(ent.plan) ? "included" : "active") : ent?.pending.includes(code) ? "pending" : "off";
  const badge: Record<string, [string, string, string]> = { included: ["প্ল্যানে আছে", "In your plan", "badge-ok"], active: ["চালু", "Active", "badge-ok"],
    pending: ["অপেক্ষমাণ", "Pending", "badge-warn"], off: ["লক করা", "Locked", "badge-lock"] };
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="marketplace">
      <div className="mx-auto max-w-7xl space-y-10">
        <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "সার্ভিস মার্কেটপ্লেস" : "Service marketplace"}</h1>
          <p className="mt-1 text-sm text-slate-500">{ent?.all_unlocked ? (bn ? "ট্রায়ালে সব মডিউল খোলা। ট্রায়ালের পর প্ল্যান অনুযায়ী চলবে।" : "Your trial unlocks every module. After it, access follows your plan.") : (bn ? "যা লাগবে তা চালু করুন" : "Switch on what you need")}</p></div>
        {groups.map(([cat, title]) => (
          <section key={cat}>
            <h2 className="flex items-center gap-2 text-lg font-bold">{cat === "expert_service" && <ShieldCheck className="h-5 w-5 text-brand" />}{title}</h2>
            <div className="stagger mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(services ?? []).filter((s) => s.category === cat).map((s) => { const st = state(s.code, s.included_in_plans); const b = badge[st]; return (
                <div key={s.code} className={st === "off" ? "tile tile-locked !p-5" : "tile !p-5"}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="tile-icon"><Icon name={s.icon} className="h-5 w-5" /></span>
                    <span className={`badge ${b[2]}`}>{st === "pending" ? <Clock className="h-3 w-3" /> : st !== "off" ? <CheckCircle2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}{bn ? b[0] : b[1]}</span>
                  </div>
                  <h3 className="mt-1 font-bold">{bn ? s.name_bn : s.name_en}</h3>
                  <p className="mt-1 flex-1 text-sm text-slate-500">{bn ? s.description_bn : s.description_en}</p>
                  <p className="mt-4 font-extrabold">{formatMoney(s.monthly_price, "BDT", loc)}<span className="text-xs font-normal text-slate-500">{bn ? "/মাস" : "/mo"}</span></p>
                  {owner && st === "off" && <div className="mt-4">{cat === "expert_service"
                    ? <RequestServiceButton tenantId={ctx.tenant.id} code={s.code} bn={bn} />
                    : <Checkout tenantId={ctx.tenant.id} items={[{ type: "service", code: s.code }]} cycle="monthly" pay={(pay?.value ?? {}) as PayInfo} bn={bn} label={bn ? "চালু করুন" : "Activate"} />}</div>}
                </div>); })}
            </div>
          </section>
        ))}
      </div>
    </PortalShell>
  );
}
