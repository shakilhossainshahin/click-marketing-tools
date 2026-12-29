"use client";
import { Check, Code2, Copy, ExternalLink, ShieldCheck } from "lucide-react";
import { useState } from "react";

/** Website page: where the visa check lives on the agency site, and the snippet for any other website. */
export function VisaEmbedCard({ slug, bn, pageUrl, origin }: { slug: string; bn: boolean; pageUrl: string; origin: string }) {
  const L = (b: string, e: string) => (bn ? b : e);
  const [copied, setCopied] = useState(false);
  const code = `<script src="${origin}/embed/visa-check.js" data-slug="${slug}" data-lang="${bn ? "bn" : "en"}" async></script>`;
  async function copy() { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } }
  return (
    <section className="card space-y-5 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-brand"><ShieldCheck className="h-5 w-5" /></span>
        <div><h2 className="font-bold">{L("ভিসা চেক ও ডকুমেন্ট মূল্যায়ন — ওয়েবসাইটে", "Visa check & document assessment — on your website")}</h2>
          <p className="text-sm text-slate-500">{L("ভিজিটররা নিজের ফাইল চেক করবে, প্রতিটি চেক লিড হয়ে আপনার পোর্টালে আসবে।", "Visitors check their own file; every check becomes a lead in your portal.")}</p></div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-[var(--line)] p-4">
          <p className="text-sm font-semibold">{L("আপনার এজেন্সি ওয়েবসাইটে", "On your agency website")}</p>
          <p className="mt-1 text-xs text-slate-500">{L("মেনুতে ‘ভিসা চেক’ পাতা স্বয়ংক্রিয়ভাবে যুক্ত আছে।", "A ‘Visa check’ page is already in your site menu.")}</p>
          <a href={pageUrl} target="_blank" rel="noreferrer" className="btn-ghost mt-3 !py-2 text-sm"><ExternalLink className="h-4 w-4" />{L("পাতাটি দেখুন", "Open the page")}</a>
        </div>
        <div className="rounded-2xl border border-[var(--line)] p-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><Code2 className="h-4 w-4 text-brand" />{L("অন্য যেকোনো ওয়েবসাইটে (WordPress, Wix…)", "On any other website (WordPress, Wix…)")}</p>
          <p className="mt-1 text-xs text-slate-500">{L("এই কোডটি যেখানে ফর্ম দেখাতে চান সেখানে পেস্ট করুন।", "Paste this code where the form should appear.")}</p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-[var(--tint-2)] p-3 text-[11px] leading-relaxed"><code>{code}</code></pre>
          <button onClick={copy} className="btn-primary mt-3 !py-2 text-sm">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? L("কপি হয়েছে", "Copied") : L("কোড কপি", "Copy code")}</button>
        </div>
      </div>
    </section>
  );
}
