"use client";
import { useEffect, useRef, useState } from "react";

const BN = "০১২৩৪৫৬৭৮৯";
const toLatin = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));

/**
 * Animates the leading number of a label like "15+", "১ মিনিট" or "24/7" once, when it scrolls into view.
 * The server renders the real value; the animation runs exactly once and always lands on the real value.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);
  const bn = /[০-৯]/.test(value);
  const m = toLatin(value).match(/^(\d+)(.*)$/);
  const hasNum = !!m;
  const target = m ? parseInt(m[1], 10) : 0;
  const restLen = m ? m[2].length : 0;
  const [n, setN] = useState(target);

  useEffect(() => {
    const el = ref.current;
    if (!hasNum || !el || started.current || target === 0) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || started.current) return;
      started.current = true;
      io.disconnect();
      const t0 = performance.now(), dur = 1400;
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / dur);
        setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      setN(0);
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); if (started.current) setN(target); };
  }, [hasNum, target]);

  if (!hasNum) return <span className={className}>{value}</span>;
  const num = bn ? String(n).replace(/\d/g, (d) => BN[+d]) : String(n);
  const rest = value.slice(value.length - restLen);
  return <span ref={ref} className={className}>{num}{rest}</span>;
}
