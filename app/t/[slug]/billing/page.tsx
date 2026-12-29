import { CalendarClock, Receipt, Sparkles } from "lucide-react";
import { BillingPlans } from "@/components/portal/BillingPlans";
import { Checkout } from "@/components/portal/Checkout";
import type { PayInfo } from "@/components/portal/Checkout";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { getEntitlements } from "@/lib/entitlements";
import { formatMoney } from "@/lib/money";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
const ST: Record<string, [string, string, string]> = { pending: ["যাচাই হচ্ছে", "Under review", "bg-brand-soft text-brand"], verified: ["যাচাইকৃত", "Verified", "bg-emerald-400/15 text-emerald-300"],
  failed: ["বাতিল", "Rejected", "bg-red-500/10 text-red-300"], initiated: ["শুরু", "Started", "bg-[var(--tint)] text-slate-600"] };

export default async function Billing({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn"; const loc = bn ? "bn" : "en";
  const [{ ent }, { data: plans }, { data: services }, { data: pay }, { data: payments }, { data: invoices }] = await Promise.all([
    getEntitlements(ctx.tenant.id),
    ctx.sb.from("plans").select("code,name_bn,name_en,monthly_price,yearly_price").eq("is_active", true).order("sort"),
    ctx.sb.from("services").select("code,name_bn,name_en,included_in_plans,category").eq("is_active", true).order("sort"),
    ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle(),
    ctx.sb.from("payments").select("id,amount,status,provider_txn_id,created_at,orders(items)").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }).limit(20),
    ctx.sb.from("invoices").select("id,number,issued_at,status").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const { data: addons } = await ctx.sb.from("service_activations").select("id,service_code,status,current_period_end,services(name_bn,name_en,monthly_price,category)").eq("tenant_id", ctx.tenant.id).in("status", ["active", "pending_payment", "pending_review"]).order("created_at");
  const plan = (plans ?? []).find((p) => p.code === ent?.plan);
  const trial = ent?.status === "trialing";
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="billing">
      <div className="mx-auto max-w-6xl space-y-8">
        <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "প্ল্যান ও বিলিং" : "Plan & billing"}</h1></div>
        <section className="card neon-ring grid gap-5 p-6 sm:grid-cols-3">
          <div><p className="text-sm text-slate-500">{bn ? "বর্তমান প্ল্যান" : "Current plan"}</p><p className="text-gradient mt-1 text-2xl font-extrabold">{plan ? (bn ? plan.name_bn : plan.name_en) : ent?.plan}</p>
            <p className="mt-1 text-sm capitalize text-slate-600">{trial ? (bn ? "ফ্রি ট্রায়াল — সব মডিউল খোলা" : "Free trial — every module unlocked") : `${ent?.status} · ${ent?.cycle}`}</p></div>
          <div className="flex items-center gap-3"><CalendarClock className="h-9 w-9 text-brand" /><div><p className="text-sm text-slate-500">{trial ? (bn ? "ট্রায়াল বাকি" : "Trial left") : (bn ? "নবায়ন" : "Renews")}</p>
            <p className="text-xl font-extrabold">{trial ? `${ent?.days_left} ${bn ? "দিন" : "days"}` : ent?.period_end ? new Date(ent.period_end).toLocaleDateString(bn ? "bn-BD" : "en-GB", { dateStyle: "medium" }) : "—"}</p></div></div>
          <div className="flex items-center gap-3"><Sparkles className="h-9 w-9 text-brand" /><div><p className="text-sm text-slate-500">{bn ? "চালু সার্ভিস" : "Active services"}</p><p className="text-xl font-extrabold">{ent?.services.length ?? 0}</p></div></div>
        </section>
        <BillingPlans plans={plans ?? []} services={services ?? []} current={ent?.plan ?? ""} tenantId={ctx.tenant.id} pay={(pay?.value ?? {}) as PayInfo} bn={bn} />
        <section className="card p-5">
          <h2 className="font-bold">{bn ? "অ্যাড-অন সাবস্ক্রিপশন" : "Add-on subscriptions"}</h2>
          {addons?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{addons.map((a) => { const sv = a.services as unknown as { name_bn: string; name_en: string; monthly_price: number; category: string } | null;
            const days = a.current_period_end ? Math.ceil((new Date(a.current_period_end).getTime() - Date.now()) / 86400000) : null; return (
            <li key={a.id} className="flex flex-col gap-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span><b>{bn ? sv?.name_bn : sv?.name_en}</b><span className="block text-xs text-slate-500">{a.status === "active" ? (days != null ? (bn ? `${days} দিন বাকি` : `${days} days left`) : (bn ? "চালু" : "Active")) : (bn ? "অপেক্ষমাণ" : "Pending")}</span></span>
              {a.status === "active" && sv?.category !== "expert_service" && ["tenant_owner", "tenant_admin"].includes(ctx.role) && <span className="sm:w-56"><Checkout tenantId={ctx.tenant.id} items={[{ type: "service", code: a.service_code }]} cycle="monthly" pay={(pay?.value ?? {}) as PayInfo} bn={bn} primary={false} label={`${bn ? "নবায়ন" : "Renew"} · ${formatMoney(sv?.monthly_price ?? 0, "BDT", loc)}`} /></span>}
            </li>); })}</ul> : <p className="mt-3 text-sm text-slate-500">{bn ? "কোনো অ্যাড-অন নেই — মার্কেটপ্লেস থেকে সাবস্ক্রাইব করুন।" : "No add-ons yet — subscribe from the Marketplace."}</p>}
        </section>
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card p-5">
            <h2 className="font-bold">{bn ? "পেমেন্ট" : "Payments"}</h2>
            {payments?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{payments.map((p) => { const s = ST[p.status] ?? ST.initiated; return (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><span className="block font-semibold">{formatMoney(p.amount, "BDT", loc)}</span><span className="block truncate text-xs text-slate-500">{p.provider_txn_id}</span></span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${s[2]}`}>{bn ? s[0] : s[1]}</span></li>); })}</ul>
              : <p className="mt-3 text-sm text-slate-500">{bn ? "এখনো কোনো পেমেন্ট নেই।" : "No payments yet."}</p>}
          </section>
          <section className="card p-5">
            <h2 className="font-bold">{bn ? "ইনভয়েস" : "Invoices"}</h2>
            {invoices?.length ? <ul className="mt-3 divide-y divide-[var(--line-soft)]">{invoices.map((i) => (
              <li key={i.id} className="flex items-center justify-between py-3 text-sm"><span className="flex items-center gap-2"><Receipt className="h-4 w-4 text-brand" /><b className="font-mono">{i.number}</b></span>
                <span className="text-xs text-slate-500">{i.issued_at ? new Date(i.issued_at).toLocaleDateString(bn ? "bn-BD" : "en-GB") : ""}</span></li>))}</ul>
              : <p className="mt-3 text-sm text-slate-500">{bn ? "পেমেন্ট যাচাই হলে ইনভয়েস এখানে আসবে।" : "Invoices appear here once a payment is verified."}</p>}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
