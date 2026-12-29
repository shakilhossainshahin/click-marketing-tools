import { Lock, Sparkles } from "lucide-react";
import Link from "next/link";

/** Shown instead of a module the agency's plan doesn't include. */
export function UpgradeCard({ base, bn, title, plans }: { base: string; bn: boolean; title: string; plans: string[] }) {
  return (
    <div className="card neon-ring mx-auto max-w-xl p-8 text-center sm:p-10">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-soft text-brand shadow-[0_0_30px_-6px_var(--brand)]"><Lock className="h-7 w-7" /></span>
      <h1 className="mt-6 text-2xl font-extrabold">{title}</h1>
      <p className="mt-3 text-slate-600">{bn ? `এই মডিউল আপনার বর্তমান প্ল্যানে নেই। ${plans.join(", ")} প্ল্যানে আপগ্রেড করুন অথবা অ্যাড-অন হিসেবে চালু করুন।` : `This module isn't in your current plan. Upgrade to ${plans.join(", ")} or switch it on as an add-on.`}</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href={`${base}/billing`} className="btn-primary"><Sparkles className="h-4 w-4" />{bn ? "প্ল্যান আপগ্রেড" : "Upgrade plan"}</Link>
        <Link href={`${base}/marketplace`} className="btn-ghost">{bn ? "মার্কেটপ্লেস" : "Marketplace"}</Link>
      </div>
    </div>
  );
}
