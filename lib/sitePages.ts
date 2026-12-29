// Public site pages: nav order + per-page hero copy (bn/en).
export const SITE_PAGES = [
  { slug: "features", icons: ["users", "file-text", "calculator", "bot"], hue: 0,
    bn: { nav: "ফিচার", eyebrow: "প্রোডাক্ট", title: "এজেন্সির প্রতিটি ডেস্কের জন্য একটি অ্যাপ", sub: "সিআরএম, ক্লায়েন্ট পোর্টাল, ভিসা ফাইল, হিসাব, সাব-এজেন্ট, কল সেন্টার আর এআই — সব একসাথে কাজ করে।" },
    en: { nav: "Features", eyebrow: "Product", title: "One app for every desk in your agency", sub: "CRM, client portal, visa files, accounts, sub-agents, call center and AI — all working together." } },
  { slug: "services", icons: ["plane", "stamp", "handshake", "graduation-cap"], hue: 12,
    bn: { nav: "সার্ভিস", eyebrow: "এক্সপার্ট সার্ভিস", title: "দরকার হলে বিশেষজ্ঞ টিম আপনার পাশে", sub: "ভিসা প্রসেসিং, এয়ার টিকেটিং, ওয়ার্ক পারমিট নেটওয়ার্ক, স্টুডেন্ট অ্যাডমিশন — অ্যাপ থেকেই অনুরোধ করুন।" },
    en: { nav: "Services", eyebrow: "Expert services", title: "Specialists on your side when you need them", sub: "Visa processing, air ticketing, work-permit network, student admission — request them right in the app." } },
  { slug: "how-it-works", icons: ["globe", "users", "workflow", "phone-call"], hue: -12,
    bn: { nav: "কীভাবে কাজ করে", eyebrow: "শুরু করা সহজ", title: "রেজিস্ট্রেশন থেকে প্রথম ক্লায়েন্ট — কয়েক মিনিটে", sub: "নিজের পোর্টাল, নিজের ওয়েবসাইট, লিড থেকে ফ্লাইট পর্যন্ত পুরো যাত্রা এক জায়গায়।" },
    en: { nav: "How it works", eyebrow: "Getting started", title: "From sign-up to first client in minutes", sub: "Your portal, your website, and the whole journey from lead to flight in one place." } },
  { slug: "pricing", icons: [], hue: 0, bn: { nav: "মূল্য" }, en: { nav: "Pricing" } },
  { slug: "faq", icons: ["bot", "network", "file-text", "users"], hue: 18,
    bn: { nav: "প্রশ্নোত্তর", eyebrow: "প্রশ্নোত্তর", title: "এজেন্সিগুলো যা জানতে চায়", sub: "ব্র্যান্ডিং, পেমেন্ট, নিরাপত্তা আর ভাষা নিয়ে সাধারণ প্রশ্নের উত্তর।" },
    en: { nav: "FAQ", eyebrow: "FAQ", title: "Questions agencies ask us", sub: "Answers about branding, payments, security and language." } },
  { slug: "contact", icons: [], hue: 0, bn: { nav: "যোগাযোগ" }, en: { nav: "Contact" } },
] as const;
export function heroFor(slug: string, locale: string) {
  const p = SITE_PAGES.find((x) => x.slug === slug)!;
  return { ...(locale === "en" ? p.en : p.bn) as { nav: string; eyebrow: string; title: string; sub: string }, icons: [...p.icons], hue: p.hue };
}
