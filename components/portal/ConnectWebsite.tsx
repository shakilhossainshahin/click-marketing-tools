import { Bot, Code2, Globe, KeyRound, LayoutDashboard, Link2, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { CopyField } from "@/components/admin/CopyField";

/** How the agency's website (built-in or their own) connects to this portal, with copy-paste snippets. */
export function ConnectWebsite({ slug, origin, siteUrl, base, bn, root }: { slug: string; origin: string; siteUrl: string; base: string; bn: boolean; root: string }) {
  const L = (b: string, e: string) => (bn ? b : e);
  const lang = bn ? "bn" : "en";
  const lead = `<div id="cmt-lead-form"></div>\n<script src="${origin}/embed/leads.js" data-key="YOUR_API_KEY" data-lang="${lang}"></script>`;
  const visa = `<div id="cmt-visa-check"></div>\n<script src="${origin}/embed/visa-check.js" data-slug="${slug}" data-lang="${lang}" async></script>`;
  const voice = `<script src="${origin}/embed/voice.js" data-slug="${slug}" data-lang="${lang}" defer></script>`;
  const api = `curl -X POST ${origin}/api/py/public/leads \\\n  -H "Content-Type: application/json" -H "X-API-Key: YOUR_API_KEY" \\\n  -d '{"name":"Rahim","phone":"01700000000","country":"Japan","service":"work","message":"From my site"}'`;
  const flow: [typeof Globe, string, string][] = [
    [Globe, L("ওয়েবসাইট", "Website"), L("ফর্ম, ভিসা চেক, ভয়েস বাটন", "Form, visa check, voice button")],
    [Users, L("লিডস (CRM)", "Leads (CRM)"), L("সাথে সাথে পোর্টালে + স্টাফ নোটিফিকেশন", "Instantly in the portal + staff alert")],
    [Bot, L("এআই ফলো-আপ", "AI follow-up"), L("ভয়েস এজেন্ট কল করে, TY AI উত্তর দেয়", "Voice agent calls, TY AI replies")],
    [LayoutDashboard, L("ক্লায়েন্ট পোর্টাল", "Client portal"), L("কাস্টমার লগইন করে ফাইল, ডকুমেন্ট, পেমেন্ট দেখে", "Customers log in to see files, documents, payments")],
  ];
  return (
    <section className="card space-y-6 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-brand"><Link2 className="h-5 w-5" /></span>
        <div><h2 className="font-bold">{L("ওয়েবসাইট কীভাবে পোর্টালের সাথে যুক্ত", "How your website connects to this portal")}</h2>
          <p className="text-sm text-slate-500">{L("ওয়েবসাইটে যা আসে সব এখানেই আসে — আলাদা কিছু সেটআপ লাগে না।", "Everything that happens on your website lands here — nothing separate to set up.")}</p></div>
      </div>
      <ol className="grid gap-3 sm:grid-cols-4">
        {flow.map(([I, t, d], i) => (
          <li key={t} className="relative rounded-2xl border border-[var(--line)] bg-[var(--tint)] p-4">
            <span className="absolute right-3 top-3 text-xs font-bold text-slate-400">{i + 1}</span>
            <I className="h-5 w-5 text-brand" /><p className="mt-2 text-sm font-semibold">{t}</p><p className="mt-0.5 text-xs text-slate-500">{d}</p>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--line)] p-4">
          <p className="flex items-center gap-2 font-semibold"><Globe className="h-4 w-4 text-brand" />{L("১. বিল্ট-ইন ওয়েবসাইট (সবচেয়ে সহজ)", "1. Built-in website (easiest)")}</p>
          <p className="mt-1 text-xs text-slate-500">{L("উপরের এডিটরে সাজিয়ে Publish দিন। ফর্ম, ভিসা চেক আর ভয়েস বাটন আগে থেকেই যুক্ত।", "Design it in the editor above and Publish. Form, visa check and voice button are already wired in.")}</p>
          <CopyField label={L("আপনার সাইট", "Your site")} value={siteUrl} />
          <p className="mt-3 text-xs text-slate-500">{L(`নিজের ডোমেইন (যেমন www.youragency.com): DNS-এ CNAME → cname.vercel-dns.com দিন, তারপর সাপোর্টে ডোমেইনটি পাঠান — আমরা যুক্ত করে SSL চালু করব। সাবডোমেইন: ${slug}.${root}`, `Own domain (e.g. www.youragency.com): add a CNAME → cname.vercel-dns.com in your DNS, then send the domain to support — we attach it with SSL. Subdomain: ${slug}.${root}`)}</p>
        </div>
        <div className="rounded-2xl border border-[var(--line)] p-4">
          <p className="flex items-center gap-2 font-semibold"><Code2 className="h-4 w-4 text-brand" />{L("২. আপনার নিজের ওয়েবসাইট (WordPress, Wix, যেকোনো HTML)", "2. Your own website (WordPress, Wix, any HTML)")}</p>
          <p className="mt-1 text-xs text-slate-500">{L("নিচের কোড যেখানে দেখাতে চান সেখানে পেস্ট করুন।", "Paste these where you want them to appear.")}</p>
          <CopyField multiline label={L("লিড ফর্ম (API কী লাগবে)", "Lead form (needs an API key)")} value={lead} />
          <CopyField multiline label={L("ভিসা চেক", "Visa check")} value={visa} />
          <CopyField multiline label={L("ভয়েস এআই বাটন", "Voice AI button")} value={voice} />
        </div>
      </div>
      <div className="rounded-2xl border border-[var(--line)] p-4">
        <p className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4 text-brand" />{L("৩. API (ডেভেলপার, Facebook Lead Ads, Zapier, অ্যাপ)", "3. API (developers, Facebook Lead Ads, Zapier, apps)")}</p>
        <CopyField multiline value={api} />
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500"><Link href={`${base}/integrations`} className="font-semibold text-brand">{L("API কী তৈরি করুন →", "Create an API key →")}</Link>
          <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" />{L("কাস্টমার লগইন:", "Customer login:")} <code className="font-mono">{siteUrl}/login</code></span></p>
      </div>
    </section>
  );
}
