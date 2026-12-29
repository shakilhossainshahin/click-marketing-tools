"use client";
import { ArrowLeft, ArrowRight, Briefcase, CheckCircle2, FileWarning, GraduationCap, Loader2, Plane, RotateCcw, ShieldCheck, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export type VisaDoc = { key: string; bn: string; en: string; weight?: number; types?: string[] };
export type VisaConfig = { countries: string[]; types: Record<string, VisaDoc[]>; extras?: Record<string, VisaDoc[]> };
export type Verdict = "strong" | "possible" | "needs_work";
type Result = { id: string; score: number; verdict: Verdict; missing: { key: string; label: string }[]; docs_total?: number; docs_ready?: number };

export const VERDICT: Record<Verdict, { color: string; bn: string; en: string; tip: [string, string] }> = {
  strong: { color: "#10b981", bn: "ফাইল শক্তিশালী", en: "Strong file",
    tip: ["আপনার প্রোফাইল ভালো অবস্থায় আছে। বাকি ডকুমেন্ট জমা দিলেই প্রসেস শুরু করা যাবে।", "Your profile looks good. Submit the remaining documents and the process can start."] },
  possible: { color: "#f59e0b", bn: "সম্ভাবনা আছে", en: "Good chance",
    tip: ["কিছু ডকুমেন্ট ও তথ্য বাকি। এগুলো ঠিক করলে আপনার ফাইল শক্তিশালী হবে।", "A few documents and details are missing. Fix these and your file becomes strong."] },
  needs_work: { color: "#f43f5e", bn: "আরও প্রস্তুতি দরকার", en: "Needs more preparation",
    tip: ["এখনই আবেদন করলে ঝুঁকি বেশি। নিচের ডকুমেন্টগুলো প্রস্তুত করুন, আমাদের কাউন্সেলর সাহায্য করবে।", "Applying now is risky. Prepare the documents below — our counsellor will help."] },
};
export const VISA_TYPES: [string, string, string][] = [["work", "ওয়ার্ক ভিসা", "Work visa"], ["student", "স্টুডেন্ট ভিসা", "Student visa"], ["visit", "ভিজিট / ট্যুরিস্ট", "Visit / tourist"]];
const TYPE_ICON: Record<string, typeof Briefcase> = { work: Briefcase, student: GraduationCap, visit: Plane };
const PASSPORT: [number, string, string][] = [[3, "৬ মাসের কম", "Under 6 months"], [9, "৬–১২ মাস", "6–12 months"], [24, "১ বছরের বেশি", "Over 1 year"]];

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${on ? "border-[var(--brand)] bg-brand-soft text-brand shadow-[0_0_24px_-10px_var(--brand)]" : "border-[var(--line)] text-slate-600 hover:border-[var(--brand)]"}`}>
      {children}
    </button>
  );
}
function Q({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><p className="mb-2 text-sm font-semibold">{label}</p>{children}</div>;
}

/**
 * Visa check & document assessment. Same engine everywhere:
 * client portal (mode "client"), agency website / embeds (mode "public"), staff walk-ins (mode "staff").
 * Scoring happens in the database (submit_visa_check) so every surface gives the same answer.
 */
export function VisaCheck({ slug, bn, mode, docsHref, embed = false, onDone }: {
  slug: string; bn: boolean; mode: "client" | "staff" | "public"; docsHref?: string; embed?: boolean; onDone?: () => void;
}) {
  const L = (b: string, e: string) => (bn ? b : e);
  const [cfg, setCfg] = useState<VisaConfig | null>(null);
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState(""); const [type, setType] = useState("work");
  const [months, setMonths] = useState(24);
  const [funds, setFunds] = useState<boolean | null>(null); const [offer, setOffer] = useState<boolean | null>(null); const [refused, setRefused] = useState<boolean | null>(null);
  const [have, setHave] = useState<string[]>([]);
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [res, setRes] = useState<Result | null>(null);

  useEffect(() => {
    supabaseBrowser().rpc("visa_check_config").then(({ data }) => setCfg((data as VisaConfig | null) ?? { countries: [], types: {} }));
  }, []);
  useEffect(() => {
    if (!embed) return;
    const send = () => window.parent?.postMessage({ type: "cmt-visa-height", h: document.documentElement.scrollHeight }, "*");
    const ro = new ResizeObserver(send); ro.observe(document.body); send();
    return () => ro.disconnect();
  }, [embed]);

  const docs = useMemo(() => {
    if (!cfg) return [] as VisaDoc[];
    const extra = (cfg.extras?.[country.trim()] ?? []).filter((d) => !d.types?.length || d.types.includes(type));
    return [...(cfg.types?.[type] ?? []), ...extra];
  }, [cfg, type, country]);
  const total = mode === "client" ? 3 : 4;
  const titles = [L("গন্তব্য", "Destination"), L("প্রোফাইল", "Profile"), L("ডকুমেন্ট", "Documents"), L("যোগাযোগ", "Contact")].slice(0, total);
  const offerLabel = type === "work" ? L("জব অফার / ভিসা কপি আছে?", "Do you have a job offer / visa copy?")
    : type === "student" ? L("ভর্তির অফার লেটার আছে?", "Do you have an admission offer?") : L("আমন্ত্রণপত্র / হোটেল বুকিং আছে?", "Do you have an invitation / hotel booking?");
  const ok = step === 0 ? country.trim().length > 1
    : step === 1 ? funds !== null && offer !== null && refused !== null
    : step === 2 ? true
    : name.trim().length > 1 && (mode === "staff" || phone.trim().length >= 6);
  const ready = have.filter((k) => docs.some((d) => d.key === k)).length;
  const toggle = (k: string) => setHave((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]));

  async function submit() {
    setBusy(true); setErr("");
    const { data, error } = await supabaseBrowser().rpc("submit_visa_check", { p_slug: slug, p: {
      country: country.trim(), visa_type: type, passport_months: months, funds, offer, refused, have,
      name: name.trim(), phone: phone.trim(), email: email.trim(), lang: bn ? "bn" : "en", source: embed ? "embed" : "website" } });
    setBusy(false);
    if (error) {
      setErr(/rate_limited/.test(error.message) ? L("অনেকবার চেষ্টা হয়েছে, কিছুক্ষণ পর আবার চেষ্টা করুন।", "Too many tries — please wait a few minutes.")
        : /invalid_lead/.test(error.message) ? L("নাম ও মোবাইল নম্বর সঠিকভাবে দিন।", "Please enter your name and mobile number.")
        : L("জমা দেওয়া যায়নি, আবার চেষ্টা করুন।", "Couldn't submit — please try again."));
      return;
    }
    setRes(data as Result); onDone?.();
  }
  function next() { if (step + 1 < total) setStep(step + 1); else submit(); }
  function reset() { setRes(null); setStep(0); setHave([]); setFunds(null); setOffer(null); setRefused(null); setErr(""); }

  const v = res ? VERDICT[res.verdict] : null;
  return (
    <div className="card overflow-hidden !p-0">
      <div className="border-b border-[var(--line)] p-5 sm:p-6" style={{ backgroundImage: "linear-gradient(135deg, color-mix(in oklab, var(--brand) 16%, transparent), transparent 65%)" }}>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[var(--on-brand)] shadow-[0_8px_30px_-8px_var(--brand)]" style={{ backgroundImage: "linear-gradient(135deg,var(--brand-2),var(--brand),var(--accent))" }}><ShieldCheck className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold sm:text-xl">{L("ভিসা চেক ও ডকুমেন্ট মূল্যায়ন", "Visa check & document assessment")}</h2>
            <p className="text-sm text-slate-500">{L("২ মিনিটে জানুন আপনার ফাইল কতটা প্রস্তুত", "Find out in 2 minutes how ready your file is")}</p>
          </div>
        </div>
        {!res && (
          <div className="mt-5">
            <div className="flex justify-between gap-2 text-[11px] font-semibold text-slate-500 sm:text-xs">{titles.map((t, i) => <span key={t} className={i <= step ? "text-brand" : ""}>{i + 1}. {t}</span>)}</div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--tint-2)]">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${((step + 1) / total) * 100}%`, backgroundImage: "linear-gradient(90deg,var(--brand-2),var(--brand),var(--accent))" }} />
            </div>
          </div>
        )}
      </div>

      <div className="p-5 sm:p-6">
        {res && v ? (
          <div className="animate-fade-up">
            <div className="text-center">
              <div className="mx-auto h-40 w-40 rounded-full p-2.5" style={{ background: `conic-gradient(${v.color} ${res.score * 3.6}deg, var(--tint-2) 0deg)`, boxShadow: `0 0 60px -18px ${v.color}` }}>
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[var(--bg)]">
                  <span className="text-5xl font-extrabold" style={{ color: v.color }}>{res.score}</span><span className="text-xs font-semibold text-slate-500">/ 100</span>
                </div>
              </div>
              <span className="mt-4 inline-block rounded-full px-3 py-1 text-sm font-bold" style={{ color: v.color, background: `color-mix(in oklab, ${v.color} 15%, transparent)` }}>{bn ? v.bn : v.en}</span>
              <p className="mx-auto mt-3 max-w-md text-sm text-slate-600">{bn ? v.tip[0] : v.tip[1]}</p>
            </div>
            {res.missing.length > 0 && (
              <div className="mt-6 rounded-2xl border border-[var(--line)] p-4">
                <p className="flex items-center gap-2 text-sm font-bold"><FileWarning className="h-4 w-4 text-amber-500" />{L("যে ডকুমেন্টগুলো এখনো লাগবে", "Documents you still need")} · {res.missing.length}</p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">{res.missing.map((m) => <li key={m.key} className="flex items-center gap-2 text-sm text-slate-600"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />{m.label}</li>)}</ul>
              </div>
            )}
            {mode === "public" && <p className="mt-5 text-center text-sm font-semibold text-emerald-500">{L("✓ ধন্যবাদ! আমাদের কাউন্সেলর শীঘ্রই আপনার সাথে যোগাযোগ করবে।", "✓ Thank you! Our counsellor will contact you shortly.")}</p>}
            {mode === "staff" && <p className="mt-5 text-center text-sm font-semibold text-emerald-500">{L("✓ তালিকায় যোগ হয়েছে", "✓ Added to the list")}</p>}
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {mode === "client" && docsHref && <Link href={docsHref} className="btn-primary"><Upload className="h-4 w-4" />{L("ডকুমেন্ট আপলোড করুন", "Upload documents")}</Link>}
              <button type="button" onClick={reset} className="btn-ghost"><RotateCcw className="h-4 w-4" />{L("আবার চেক করুন", "Check again")}</button>
            </div>
            <p className="mt-5 text-center text-[11px] text-slate-500">{L("এটি প্রাথমিক মূল্যায়ন, ভিসার নিশ্চয়তা নয়। চূড়ান্ত সিদ্ধান্ত দূতাবাসের।", "This is a preliminary assessment, not a visa guarantee. The embassy makes the final decision.")}</p>
          </div>
        ) : (
          <>
            {step === 0 && (
              <div className="space-y-5 animate-fade-up">
                <label className="block">
                  <span className="text-sm font-semibold">{L("কোন দেশে যেতে চান?", "Which country are you going to?")}</span>
                  <input list={`visa-countries-${slug}`} className="field-input mt-2" value={country} onChange={(e) => setCountry(e.target.value)} placeholder={L("যেমন: Saudi Arabia", "e.g. Saudi Arabia")} />
                  <datalist id={`visa-countries-${slug}`}>{(cfg?.countries ?? []).map((c) => <option key={c} value={c} />)}</datalist>
                </label>
                {!!cfg?.countries?.length && (
                  <div className="flex flex-wrap gap-2">{cfg.countries.slice(0, 10).map((c) => (
                    <button type="button" key={c} onClick={() => setCountry(c)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${country === c ? "border-[var(--brand)] bg-brand-soft text-brand" : "border-[var(--line)] text-slate-500 hover:border-[var(--brand)]"}`}>{c}</button>))}
                  </div>
                )}
                <Q label={L("ভিসার ধরন", "Visa type")}>
                  <div className="grid gap-2 sm:grid-cols-3">{VISA_TYPES.map(([k, b, e]) => { const I = TYPE_ICON[k] ?? Briefcase; return (
                    <Choice key={k} on={type === k} onClick={() => { setType(k); setHave([]); }}><I className="h-4 w-4" />{bn ? b : e}</Choice>); })}</div>
                </Q>
              </div>
            )}
            {step === 1 && (
              <div className="space-y-5 animate-fade-up">
                <Q label={L("পাসপোর্টের মেয়াদ কতদিন বাকি?", "How long is your passport still valid?")}>
                  <div className="grid grid-cols-3 gap-2">{PASSPORT.map(([m, b, e]) => <Choice key={m} on={months === m} onClick={() => setMonths(m)}>{bn ? b : e}</Choice>)}</div>
                </Q>
                {([[L("ব্যাংক স্টেটমেন্ট / প্রয়োজনীয় ফান্ড প্রস্তুত?", "Bank statement / required funds ready?"), funds, setFunds],
                   [offerLabel, offer, setOffer],
                   [L("আগে কখনো কোনো দেশের ভিসা রিফিউজ হয়েছে?", "Have you ever been refused a visa?"), refused, setRefused]] as [string, boolean | null, (v: boolean) => void][]).map(([label, val, set]) => (
                  <Q key={label} label={label}>
                    <div className="grid grid-cols-2 gap-2">
                      <Choice on={val === true} onClick={() => set(true)}>{L("হ্যাঁ", "Yes")}</Choice>
                      <Choice on={val === false} onClick={() => set(false)}>{L("না", "No")}</Choice>
                    </div>
                  </Q>
                ))}
              </div>
            )}
            {step === 2 && (
              <div className="animate-fade-up">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">{L("কোন কোন ডকুমেন্ট আপনার কাছে আছে? ট্যাপ করে চিহ্ন দিন", "Which documents do you already have? Tap to tick")}</p>
                  <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand">{ready}/{docs.length}</span>
                </div>
                {!cfg ? <Loader2 className="mt-4 h-5 w-5 animate-spin text-brand" /> : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">{docs.map((d) => { const on = have.includes(d.key); return (
                    <button type="button" key={d.key} onClick={() => toggle(d.key)}
                      className={`flex items-center gap-3 rounded-2xl border p-3 text-left text-sm transition ${on ? "border-emerald-400/60 bg-emerald-400/10" : "border-[var(--line)] hover:border-[var(--brand)]"}`}>
                      {on ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" /> : <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--line)]" />}
                      <span className="min-w-0 flex-1">{bn ? d.bn || d.en : d.en || d.bn}</span>
                      {(d.weight ?? 1) >= 3 && <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">{L("জরুরি", "Key")}</span>}
                    </button>); })}
                  </div>
                )}
              </div>
            )}
            {step === 3 && (
              <div className="grid gap-3 animate-fade-up sm:grid-cols-2">
                <input className="field-input sm:col-span-2" autoComplete="name" placeholder={L("পূর্ণ নাম", "Full name")} value={name} onChange={(e) => setName(e.target.value)} />
                <input className="field-input" type="tel" inputMode="tel" autoComplete="tel" placeholder={L("মোবাইল নম্বর", "Mobile number")} value={phone} onChange={(e) => setPhone(e.target.value)} />
                <input className="field-input" type="email" autoComplete="email" placeholder={L("ইমেইল (ঐচ্ছিক)", "Email (optional)")} value={email} onChange={(e) => setEmail(e.target.value)} />
                {mode === "public" && <p className="text-xs text-slate-500 sm:col-span-2">{L("ফলাফল সাথে সাথে দেখাবে, আর আমাদের কাউন্সেলর আপনার সাথে যোগাযোগ করবে।", "You'll see your result right away, and our counsellor will get in touch.")}</p>}
              </div>
            )}
            {err && <p className="mt-4 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-500">{err}</p>}
            <div className="mt-6 flex items-center justify-between gap-3">
              {step > 0 ? <button type="button" onClick={() => setStep(step - 1)} className="btn-ghost"><ArrowLeft className="h-4 w-4" />{L("পেছনে", "Back")}</button> : <span />}
              <button type="button" disabled={!ok || busy} onClick={next} className="btn-primary disabled:pointer-events-none disabled:opacity-50">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}{step + 1 < total ? L("পরের ধাপ", "Next") : L("ফলাফল দেখুন", "See my result")}{!busy && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
