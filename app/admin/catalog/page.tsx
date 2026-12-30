import { CouponDelete, CouponForm, PriceEditor } from "@/components/admin/AdminEditors";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { fmtDate, getAdmin } from "@/lib/admin";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plans & services · Super admin" };
type Plan = { id: string; code: string; name_en: string; name_bn: string; monthly_price: number; yearly_price: number; is_active: boolean };
type Svc = Plan & { category: string; activation_mode: string; included_in_plans: string[] };
type Cp = { id: string; code: string; percent_off: number | null; amount_off: number | null; valid_to: string | null; max_redemptions: number | null; times_redeemed: number };

/** Catalog: plan and service prices (shown on the public pricing page and in every portal), visibility, and coupons. */
export default async function Catalog() {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const [{ data: pl }, { data: sv }, { data: cp }] = await Promise.all([
    a.sb.from("plans").select("*").order("sort"),
    a.sb.from("services").select("*").order("sort"),
    a.sb.from("coupons").select("*").order("created_at", { ascending: false }),
  ]);
  const plans = (pl ?? []) as Plan[];
  const svcs = (sv ?? []) as Svc[];
  const coupons = (cp ?? []) as Cp[];
  const cats = ["module", "addon", "expert_service"];
  return (
    <AdminShell active="catalog" email={a.email} title="Plans & services" sub="Prices are in taka. Changes go live on the pricing page and in every agency portal right away.">
      <section className="card p-5">
        <h2 className="font-bold">Plans</h2>
        <ul className="mt-3 divide-y divide-[var(--line-soft)]">
          {plans.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <span><b>{p.name_en}</b> <span className="text-sm text-slate-500">· {p.name_bn} · <code>{p.code}</code></span></span>
              <PriceEditor table="plans" id={p.id} monthly={p.monthly_price} yearly={p.yearly_price} active={p.is_active} />
            </li>
          ))}
        </ul>
      </section>
      {cats.map((c) => {
        const list = svcs.filter((s) => s.category === c);
        if (!list.length) return null;
        return (
          <section key={c} className="card mt-6 p-5">
            <h2 className="font-bold">{c === "module" ? "Modules" : c === "addon" ? "Add-ons" : "Expert services"} · {list.length}</h2>
            <ul className="mt-3 divide-y divide-[var(--line-soft)]">
              {list.map((s) => (
                <li key={s.id} className="flex flex-col gap-3 py-3.5 lg:flex-row lg:items-center lg:justify-between">
                  <span className="min-w-0"><b>{s.name_en}</b> <span className="text-sm text-slate-500">· <code>{s.code}</code></span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {s.included_in_plans.length ? s.included_in_plans.map((p) => <span key={p} className="badge badge-ok capitalize">{p}</span>) : <span className="badge badge-muted">Not in any plan</span>}
                      {s.activation_mode === "manual_review" && <span className="badge badge-warn">Manual review</span>}
                    </span></span>
                  <PriceEditor table="services" id={s.id} monthly={s.monthly_price} yearly={s.yearly_price} active={s.is_active} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <section className="card mt-6 p-5">
        <h2 className="font-bold">Coupons · {coupons.length}</h2>
        <p className="mt-1 text-sm text-slate-500">Agencies type the code at checkout.</p>
        <div className="mt-4"><CouponForm /></div>
        <ul className="mt-4 divide-y divide-[var(--line-soft)]">
          {coupons.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span><b className="font-mono">{c.code}</b> <span className="badge badge-lock ml-1">{c.percent_off ? `${c.percent_off}% off` : `${formatMoney(c.amount_off ?? 0, "BDT", "en")} off`}</span>
                <span className="ml-2 text-slate-500">used {c.times_redeemed}{c.max_redemptions ? `/${c.max_redemptions}` : ""} · until {fmtDate(c.valid_to)}</span></span>
              <CouponDelete id={c.id} />
            </li>
          ))}
          {!coupons.length && <li className="py-3 text-sm text-slate-500">No coupons yet.</li>}
        </ul>
      </section>
    </AdminShell>
  );
}
