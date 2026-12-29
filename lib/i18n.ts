import bn from "@/messages/bn.json";
import en from "@/messages/en.json";

export const locales = ["bn", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "bn";
export type Messages = typeof bn;

const dictionaries: Record<Locale, Messages> = { bn, en };

export function isLocale(v: string): v is Locale {
  return (locales as readonly string[]).includes(v);
}

export function getMessages(locale: string): Messages {
  return dictionaries[isLocale(locale) ? locale : defaultLocale];
}

/** Pick the bn/en variant of a database field, e.g. pick(plan, "name", "bn") -> plan.name_bn */
export function pick(row: object, field: string, locale: string): string {
  const r = row as Record<string, unknown>;
  return String(r[`${field}_${locale}`] ?? r[`${field}_en`] ?? "");
}
