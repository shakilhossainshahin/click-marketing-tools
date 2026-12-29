"use client";
import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
/** Registers the service worker and offers "Install app" (Android/desktop prompt, iPhone instructions). */
export function InstallApp() {
  const [evt, setEvt] = useState<BIP | null>(null); const [ios, setIos] = useState(false); const [hide, setHide] = useState(true); const [bn, setBn] = useState(true);
  useEffect(() => {
    setBn(document.documentElement.lang !== "en");
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (standalone || localStorage.getItem("cmt-install-dismissed") === "1") return;
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); setHide(false); };
    window.addEventListener("beforeinstallprompt", onBip);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent) && location.pathname.includes("dashboard")) { setIos(true); setHide(false); }
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);
  if (hide) return null;
  return (
    <div className="glass fixed inset-x-3 top-3 z-50 flex items-center gap-3 !rounded-2xl !bg-[var(--panel)] p-3 text-sm lg:inset-x-auto lg:right-6 lg:top-20 lg:w-96">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">{ios ? <Share className="h-5 w-5" /> : <Download className="h-5 w-5" />}</span>
      <span className="min-w-0 flex-1">{ios ? (bn ? "অ্যাপ হিসেবে পেতে: শেয়ার ⬆️ → \"Add to Home Screen\"" : "Install: tap Share ⬆️ → \"Add to Home Screen\"")
        : (bn ? "পোর্টালটি অ্যাপ হিসেবে ইনস্টল করুন" : "Install this portal as an app")}</span>
      {!ios && <button className="btn-primary !px-3 !py-2 text-xs" onClick={async () => { await evt?.prompt(); setHide(true); }}>{bn ? "ইনস্টল" : "Install"}</button>}
      <button aria-label="close" className="rounded-lg p-1.5 text-slate-500" onClick={() => { localStorage.setItem("cmt-install-dismissed", "1"); setHide(true); }}><X className="h-4 w-4" /></button>
    </div>
  );
}
