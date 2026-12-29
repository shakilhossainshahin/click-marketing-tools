import type { CSSProperties } from "react";

export type Theme = { brand: string; brand2: string; accent?: string };

/** Platform theme: neon orange liquid glass. */
export const platformTheme: Theme = { brand: "#ff7a1a", brand2: "#ffb347", accent: "#ff3d2e" };

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
// Database defaults that mean "agency hasn't picked colours yet" -> use the platform theme.
const UNSET = new Set(["#1d4ed8", "#0f172a"]);

/** Turn a theme into CSS variables. Missing/invalid/unset values fall back to the platform theme. */
export function themeVars(t: Partial<Theme> | null | undefined): CSSProperties {
  const ok = (v: string | undefined, d: string) => (v && HEX.test(v) && !UNSET.has(v.toLowerCase()) ? v : d);
  const brand = ok(t?.brand, platformTheme.brand);
  return {
    "--brand": brand,
    "--brand-2": ok(t?.brand2, brand === platformTheme.brand ? platformTheme.brand2 : brand),
    "--accent": ok(t?.accent, platformTheme.accent!),
  } as CSSProperties;
}
