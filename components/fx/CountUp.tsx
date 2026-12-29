"use client";
import { useEffect, useRef, useState } from "react";

const BN = "০১২৩৪৫৬৭৮৯";
const toLatin = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));

/** Animates the leading number of a label like "15+", "১ মিনিট" or "24/7" when it scrolls into view. */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const bn = /[০-৯]/.test(value);
  const m = toLatin(value).match(/^(\d+)(.*)$/);
  const target = m ? parseInt(m[1], 10) : 0;
  const [n, setN] = useState(target); // real value until the animation starts
  useEffect(() => {
    if (!m || !ref.current) return;
    const el = ref.current;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect(); setN(0);
      const t0 = performance.now(), dur = 1400;
      const tick = (t: number) => { const p = Math.min(1, (t - t0) / dur); setN(Math.round(target * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    io.observe(el); return () => io.disconnect();
  }, [m, target]);
  if (!m) return <span className={className}>{value}</span>;
  const num = bn ? String(n).replace(/\d/g, (d) => BN[+d]) : String(n);
  const rest = value.slice(value.length - m[2].length);
  return <span ref={ref} className={className}>{num}{rest}</span>;
}
