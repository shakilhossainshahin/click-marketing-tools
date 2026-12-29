"use client";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/links";
import { formatMoney } from "@/lib/money";
import { supabaseBrowser } from "@/lib/supabase/client";

export type PayInfo = { bkash?: string; nagad?: string; bank?: string; note_bn?: string; note_en?: string };
type Order = { order_id: string; items: { name: string; amount: number }[]; subtotal: number; discount: number; tax: number; total: number; cycle: string };

/** Checkout drawer: server-priced order -> pay by bKash/Nagad/bank -> submit TrxID -> admin verifies -> plan/add-on activates. */
export function Checkout({ tenantId, items, cycle, pay, bn, label, primary = true }: {
  tenantId: string; items: { type: "plan" | "service"; code: string }[]; cycle: "monthly" | "yearly"; pay: PayInfo; bn: boolean; label: string; primary?: boolean;
}) {
  const sb = supabaseBrowser(); const router = useRouter(); const loc = bn ? "bn" : "en";
  const [order, setOrder] = useState<Order | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [method, setMethod] = useState("bkash"); const [ref, setRef] = useState(""); const [coupon, setCoupon] = useState(""); const [done, setDone] = useState(false);
  async function start(withCoupon?: string) {
    setBusy(true); setErr("");
    const { data, error } = await sb.rpc("create_order", { p_tenant: tenantId, p_items: items, p_cycle: cycle, p_coupon: withCoupon || null });
    setBusy(false); if (error) { setErr(/coupon/.test(error.message) ? (bn ? "কুপন সঠিক নয়" : "Invalid coupon") : error.message); return; }
    setOrder(data as Order);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!order) return; setBusy(true); setErr("");
    const { error } = await sb.rpc("submit_manual_payment", { p_order: order.order_id, p_method: method, p_reference: ref });
    setBusy(false); if (error) { setErr(error.message); return; } setDone(true); router.refresh();
  }
  async function payOnline() {
    if (!order) return; setBusy(true); setErr("");
    const { data: { session } } = await sb.auth.getSession();
    const r = await apiPost<{ connected: boolean; url?: string }>("/payments/sslcommerz/init", { order_id: order.order_id }, session?.access_token);
    setBusy(false);
    if (r.ok && r.data.url) { window.location.href = r.data.url; return; }
    setErr(bn ? "অনলাইন পেমেন্ট এখনো চালু হয়নি — নিচে বিকাশ/ব্যাংকে পেমেন্ট করে ট্রানজেকশন আইডি দিন।" : "Online payment isn't switched on yet — pay by bKash/bank below and enter the transaction ID.");
  }
  const close = () => { setOrder(null); setDone(false); setRef(""); setErr(""); };
  return (
    <>
      <button onClick={() => start()} disabled={busy} className={`${primary ? "btn-primary" : "btn-ghost"} w-full`}>{busy && !order ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{label}</button>
      {err && !order && <p className="mt-2 text-xs text-red-300">{err}</p>}
      {order && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={close} />
          <div className="glass relative max-h-[92dvh] w-full max-w-md animate-fade-up overflow-y-auto !rounded-b-none !bg-[var(--panel)] p-6 sm:!rounded-3xl">
            <button onClick={close} className="absolute right-4 top-4 rounded-lg p-2 hover:bg-[var(--tint-2)]"><X className="h-5 w-5" /></button>
            {done ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-300" />
                <h2 className="mt-4 text-xl font-extrabold">{bn ? "পেমেন্ট জমা হয়েছে" : "Payment submitted"}</h2>
                <p className="mt-2 text-sm text-slate-600">{bn ? "আমরা ট্রানজেকশন যাচাই করে প্ল্যান চালু করব — নোটিফিকেশনে জানানো হবে।" : "We'll verify the transaction and activate it — you'll get a notification."}</p>
                <button onClick={close} className="btn-primary mt-6">{bn ? "ঠিক আছে" : "Done"}</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-5">
                <h2 className="text-xl font-extrabold">{bn ? "চেকআউট" : "Checkout"}</h2>
                <ul className="space-y-2 text-sm">
                  {order.items.map((it, i) => <li key={i} className="flex justify-between"><span>{it.name} · {order.cycle === "yearly" ? (bn ? "বাৎসরিক" : "yearly") : (bn ? "মাসিক" : "monthly")}</span><b>{formatMoney(it.amount, "BDT", loc)}</b></li>)}
                  {order.discount > 0 && <li className="flex justify-between text-emerald-300"><span>{bn ? "ছাড়" : "Discount"}</span><b>-{formatMoney(order.discount, "BDT", loc)}</b></li>}
                  {order.tax > 0 && <li className="flex justify-between"><span>VAT</span><b>{formatMoney(order.tax, "BDT", loc)}</b></li>}
                  <li className="divider-glow my-2" />
                  <li className="flex justify-between text-lg"><span className="font-bold">{bn ? "মোট" : "Total"}</span><b className="text-gradient">{formatMoney(order.total, "BDT", loc)}</b></li>
                </ul>
                <div className="flex gap-2"><input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder={bn ? "কুপন কোড" : "Coupon code"} className="field-input !py-2.5" />
                  <button type="button" onClick={() => start(coupon)} className="btn-ghost !py-2.5">{bn ? "প্রয়োগ" : "Apply"}</button></div>
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--tint)] p-4 text-sm">
                  <p className="font-semibold">{bn ? "যেভাবে পেমেন্ট করবেন" : "How to pay"}</p>
                  {pay.bkash && <p className="mt-2">bKash: <b>{pay.bkash}</b></p>}
                  {pay.nagad && <p>Nagad: <b>{pay.nagad}</b></p>}
                  {pay.bank && <p>{pay.bank}</p>}
                  <p className="mt-2 text-xs text-slate-500">{bn ? pay.note_bn : pay.note_en}</p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {["bkash", "nagad", "bank"].map((m) => <button type="button" key={m} onClick={() => setMethod(m)} className={`rounded-2xl border px-3 py-2.5 text-sm font-semibold capitalize transition ${method === m ? "border-[var(--brand)] bg-brand-soft text-brand" : "border-[var(--line)] text-slate-600"}`}>{m === "bkash" ? "bKash" : m}</button>)}
                </div>
                <label className="block"><span className="text-sm font-semibold text-slate-700">{bn ? "ট্রানজেকশন আইডি / রেফারেন্স" : "Transaction ID / reference"}</span>
                  <input required minLength={4} value={ref} onChange={(e) => setRef(e.target.value)} className="field-input mt-1.5" placeholder="8N7A6D5C4B" /></label>
                {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err}</p>}
                <button disabled={busy} className="btn-primary w-full !py-3.5">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{bn ? "পেমেন্ট জমা দিন" : "Submit payment"}</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
