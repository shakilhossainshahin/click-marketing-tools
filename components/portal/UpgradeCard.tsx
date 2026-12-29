import { Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { Checkout, type PayInfo } from "@/components/portal/Checkout";
import { formatMoney } from "@/lib/money";
import type { Unlock } from "@/lib/portal";

/** Shown instead of a module the agency's plan doesn't include: upgrade the plan, or subscribe to just this add-on. */
export function UpgradeCard({ base, bn, title, unlock, tenantId, pay, canBuy }: {
  base: string; bn: boolean; title: string; unlock?: Unlock; tenantId: string; pay: PayInfo; canBuy: boolean;
}) {
  const plans = (unlock?.plans ?? []).map((p) => p[0].toUpperCase() + p.slice(1));
  const addon = unlock && unlock.category !== "expert_service" && unlock.addon_price != null;
  return (
    <div className="card neon-ring mx-auto max-w-xl p-8 text-center sm:p-10">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-soft text-brand shadow-[0_0_30px_-6px_var(--brand)]"><Lock className="h-7 w-7" /></span>
      <h1 className="mt-6 text-2xl font-extrabold">{title}</h1>
      <p className="mt-3 text-slate-600">{bn
        ? `এই সেকশন আপনার বর্তমান প্ল্যানে নেই।${plans.length ? ` ${plans.join(" / ")} প্ল্যানে আপগ্রেড করুন` : ""}${addon ? " অথবা শুধু এটি অ্যাড-অন হিসেবে সাবস্ক্রাইব করুন।" : "।"}`
        : `This section isn't in your current plan.${plans.length ? ` Upgrade to ${plans.join(" / ")}` : ""}${addon ? " or subscribe to just this add-on." : "."}`}</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <Link href={`${base}/billing`} className="btn-primary"><Sparkles className="h-4 w-4" />{bn ? "প্ল্যান আপগ্রেড" : "Upgrade plan"}</Link>
        {addon && canBuy
          ? <Checkout tenantId={tenantId} items={[{ type: "service", code: unlock!.service }]} cycle="monthly" pay={pay} bn={bn} primary={false}
              label={`${bn ? "অ্যাড-অন" : "Add-on"} · ${formatMoney(unlock!.addon_price!, "BDT", bn ? "bn" : "en")}${bn ? "/মাস" : "/mo"}`} />
          : <Link href={`${base}/marketplace`} className="btn-ghost">{bn ? "মার্কেটপ্লেস" : "Marketplace"}</Link>}
      </div>
    </div>
  );
}
