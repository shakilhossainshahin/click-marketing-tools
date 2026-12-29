"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Global micro-interactions:
 *  - .reveal elements fade/blur in when scrolled into view
 *  - glass .card surfaces get a light that follows the pointer (--mx/--my)
 */
export function Effects() {
  const path = usePathname();
  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    document.documentElement.classList.add("fx-ready");
    const scan = () => document.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => io.observe(el));
    scan();
    let t: ReturnType<typeof setTimeout> | undefined;
    const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 120); });
    mo.observe(document.body, { childList: true, subtree: true });
    let raf = 0, last: PointerEvent | null = null;
    const apply = () => {
      raf = 0; const ev = last; if (!ev) return;
      const card = (ev.target as HTMLElement | null)?.closest?.(".card") as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`); card.style.setProperty("--my", `${ev.clientY - r.top}px`);
    };
    const fine = window.matchMedia("(pointer: fine)").matches; // no cursor light work on touch screens
    const move = (ev: PointerEvent) => { last = ev; if (!raf) raf = requestAnimationFrame(apply); };
    if (fine) window.addEventListener("pointermove", move, { passive: true });
    const vis = () => document.documentElement.classList.toggle("tab-hidden", document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => { io.disconnect(); mo.disconnect(); clearTimeout(t); cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", vis); };
  }, [path]);
  return null;
}
