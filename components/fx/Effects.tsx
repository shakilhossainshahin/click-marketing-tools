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
    const mo = new MutationObserver(scan); mo.observe(document.body, { childList: true, subtree: true });
    const move = (ev: PointerEvent) => {
      const card = (ev.target as HTMLElement | null)?.closest?.(".card") as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`); card.style.setProperty("--my", `${ev.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { io.disconnect(); mo.disconnect(); window.removeEventListener("pointermove", move); };
  }, [path]);
  return null;
}
