// Display helper; amounts are integer minor units (paisa/cents), same rules as backend/cmt/pricing.py
const SYMBOLS: Record<string, string> = { BDT: "৳", USD: "$" };

export function formatMoney(minor: number, currency = "BDT", locale = "bn"): string {
  const num = new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-US", {
    maximumFractionDigits: minor % 100 ? 2 : 0,
  }).format(minor / 100);
  return (SYMBOLS[currency] ?? `${currency} `) + num;
}
