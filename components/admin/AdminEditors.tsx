"use client";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Res = { error: { message: string } | null };

/** Run one write, show errors, refresh the server page on success. */
function useAct() {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const run = async (tag: string, fn: () => Promise<Res>) => {
    setBusy(tag);
    const { error } = await fn();
    setBusy("");
    if (error) { alert(error.message); return false; }
    router.refresh();
    return true;
  };
  return { busy, run };
}
const spin = <Loader2 className="h-3.5 w-3.5 animate-spin" />;
const TENANT_STATUS = ["trial", "active", "past_due", "read_only", "suspended", "cancelled"];

/** Agency row controls: status, plan and a 14-day trial extension. */
export function AgencyActions({ id, status, plan, subId, trialEnd, plans }: {
  id: string; status: string; plan: string | null; subId: string | null; trialEnd: string | null; plans: string[];
}) {
  const { busy, run } = useAct();
  const setStatus = (v: string) => run("status", async () => await supabaseBrowser().from("tenants").update({ status: v }).eq("id", id));
  const setPlan = (v: string) => run("plan", async () => await supabaseBrowser().from("subscriptions").update({ plan_code: v }).eq("id", subId ?? ""));
  const extend = () => run("trial", async () => {
    const sb = supabaseBrowser();
    const from = Math.max(Date.now(), trialEnd ? Date.parse(trialEnd) : 0);
    const until = new Date(from + 14 * 86400000).toISOString();
    const a = await sb.from("tenants").update({ trial_ends_at: until }).eq("id", id);
    if (a.error) return a;
    return await sb.from("subscriptions").update({ current_period_end: until }).eq("tenant_id", id).eq("status", "trialing");
  });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select className="field-input !w-auto !py-1.5 text-xs" value={status} disabled={!!busy} onChange={(e) => setStatus(e.target.value)} aria-label="Agency status">
        {TENANT_STATUS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
      </select>
      {subId && (
        <select className="field-input !w-auto !py-1.5 text-xs" value={plan ?? ""} disabled={!!busy} onChange={(e) => setPlan(e.target.value)} aria-label="Plan">
          {plans.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      )}
      <button type="button" onClick={extend} disabled={!!busy} className="btn-ghost !px-3 !py-1.5 text-xs">{busy === "trial" ? spin : <Plus className="h-3.5 w-3.5" />}14-day trial</button>
      {busy && busy !== "trial" && spin}
    </div>
  );
}

/** Inline price + on/off editor for a plan or a service (prices shown in taka, stored in paisa). */
export function PriceEditor({ table, id, monthly, yearly, active }: { table: "plans" | "services"; id: string; monthly: number; yearly: number; active: boolean }) {
  const { busy, run } = useAct();
  const [m, setM] = useState(String(monthly / 100));
  const [y, setY] = useState(String(yearly / 100));
  const [on, setOn] = useState(active);
  const dirty = m !== String(monthly / 100) || y !== String(yearly / 100) || on !== active;
  const save = () => run("save", async () => await supabaseBrowser().from(table)
    .update({ monthly_price: Math.round(Number(m) * 100), yearly_price: Math.round(Number(y) * 100), is_active: on }).eq("id", id));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1 text-xs text-slate-500">৳<input className="field-input !w-24 !py-1.5 text-xs" inputMode="numeric" value={m} onChange={(e) => setM(e.target.value)} aria-label="Monthly price" />/mo</label>
      <label className="flex items-center gap-1 text-xs text-slate-500">৳<input className="field-input !w-24 !py-1.5 text-xs" inputMode="numeric" value={y} onChange={(e) => setY(e.target.value)} aria-label="Yearly price" />/yr</label>
      <button type="button" onClick={() => setOn(!on)} className={`badge ${on ? "badge-ok" : "badge-muted"}`}>{on ? "Live" : "Hidden"}</button>
      {dirty && <button type="button" onClick={save} disabled={!!busy} className="btn-primary !px-3 !py-1.5 text-xs">{busy ? spin : <Check className="h-3.5 w-3.5" />}Save</button>}
    </div>
  );
}

/** New coupon: percent or fixed taka off, optional expiry and redemption cap. */
export function CouponForm() {
  const { busy, run } = useAct();
  const [code, setCode] = useState(""); const [kind, setKind] = useState("percent"); const [val, setVal] = useState("");
  const [until, setUntil] = useState(""); const [max, setMax] = useState("");
  const save = async () => {
    const n = Number(val);
    if (!code.trim() || !n) { alert("Add a code and a discount."); return; }
    const row = {
      code: code.trim().toUpperCase(),
      percent_off: kind === "percent" ? Math.min(100, Math.round(n)) : null,
      amount_off: kind === "amount" ? Math.round(n * 100) : null,
      valid_to: until ? new Date(until).toISOString() : null,
      max_redemptions: max ? Number(max) : null,
    };
    const ok = await run("add", async () => await supabaseBrowser().from("coupons").insert(row));
    if (ok) { setCode(""); setVal(""); setUntil(""); setMax(""); }
  };
  return (
    <div className="grid gap-2 sm:grid-cols-[1.2fr_.9fr_.8fr_1fr_.7fr_auto]">
      <input className="field-input" placeholder="CODE" value={code} onChange={(e) => setCode(e.target.value)} />
      <select className="field-input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="percent">% off</option><option value="amount">৳ off</option></select>
      <input className="field-input" placeholder={kind === "percent" ? "20" : "500"} inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} />
      <input className="field-input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} aria-label="Valid until" />
      <input className="field-input" placeholder="Max uses" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} />
      <button type="button" onClick={save} disabled={!!busy} className="btn-primary">{busy ? spin : <Plus className="h-4 w-4" />}Add</button>
    </div>
  );
}

export function CouponDelete({ id }: { id: string }) {
  const { busy, run } = useAct();
  return (
    <button type="button" aria-label="Delete coupon" disabled={!!busy} className="rounded-lg p-2 text-slate-500 hover:bg-[var(--tint-2)] hover:text-brand"
      onClick={() => { if (confirm("Delete this coupon?")) run("del", async () => await supabaseBrowser().from("coupons").delete().eq("id", id)); }}>
      {busy ? spin : <Trash2 className="h-4 w-4" />}
    </button>
  );
}

/** Ticket status + a reply that lands in the agency's ticket thread. */
export function TicketControls({ id, tenantId, status }: { id: string; tenantId: string; status: string }) {
  const { busy, run } = useAct();
  const [msg, setMsg] = useState("");
  const setStatus = (v: string) => run("status", async () => await supabaseBrowser().from("support_tickets").update({ status: v }).eq("id", id));
  const reply = async () => {
    if (!msg.trim()) return;
    const ok = await run("reply", async () => {
      const sb = supabaseBrowser();
      const { data } = await sb.auth.getUser();
      return await sb.from("support_messages").insert({ tenant_id: tenantId, ticket_id: id, body: msg.trim(), author_id: data.user?.id ?? null });
    });
    if (ok) setMsg("");
  };
  return (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <select className="field-input sm:!w-36" value={status} disabled={!!busy} onChange={(e) => setStatus(e.target.value)} aria-label="Ticket status">
        {["open", "pending", "resolved", "closed"].map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <input className="field-input flex-1" placeholder="Reply to the agency…" value={msg} onChange={(e) => setMsg(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") reply(); }} />
      <button type="button" onClick={reply} disabled={!!busy || !msg.trim()} className="btn-primary !py-2.5">{busy === "reply" ? spin : <Check className="h-4 w-4" />}Send</button>
    </div>
  );
}

type Pay = { bkash?: string; nagad?: string; bank?: string; note_bn?: string; note_en?: string };
/** Payment instructions shown to agencies at checkout (platform_settings.payment_instructions). */
export function PayInfoForm({ initial }: { initial: Pay }) {
  const { busy, run } = useAct();
  const [v, setV] = useState<Pay>(initial);
  const f = (k: keyof Pay, label: string, area = false) => (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold">{label}</span>
      {area
        ? <textarea className="field-input min-h-20" value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        : <input className="field-input" value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
    </label>
  );
  const save = () => run("save", async () => await supabaseBrowser().from("platform_settings").upsert({ key: "payment_instructions", value: v }, { onConflict: "key" }));
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {f("bkash", "bKash number")}{f("nagad", "Nagad number")}
      <div className="sm:col-span-2">{f("bank", "Bank details", true)}</div>
      {f("note_bn", "Note (Bangla)", true)}{f("note_en", "Note (English)", true)}
      <div className="sm:col-span-2"><button type="button" onClick={save} disabled={!!busy} className="btn-primary">{busy ? spin : <Check className="h-4 w-4" />}Save payment details</button></div>
    </div>
  );
}
