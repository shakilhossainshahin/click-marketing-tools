import type { CSSProperties } from "react";

export type Theme = { brand: string; brand2: string; ink?: string };

/** Platform (marketing) theme. Agency portals override it with their own brand colours from the database. */
export const platformTheme: Theme = { brand: "#2563eb", brand2: "#7c3aed", ink: "#0b1220" };

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Turn a theme into CSS variables. Bad values fall back to the platform theme. */
export function themeVars(t: Partial<Theme> | null | undefined): CSSProperties {
  const ok = (v: string | undefined, d: string) => (v && HEX.test(v) ? v : d);
  return {
    "--brand": ok(t?.brand, platformTheme.brand),
    "--brand-2": ok(t?.brand2, platformTheme.brand2),
    "--ink": ok(t?.ink, platformTheme.ink!),
  } as CSSProperties;
}
