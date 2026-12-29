import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import type { Catalog, Plan, Service } from "@/lib/api";

/**
 * Price catalogue straight from Supabase (public read via RLS), cached by Next for 5 minutes.
 * No per-request Python hop, so marketing pages render from cache in milliseconds.
 */
async function rest<T>(path: string): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    next: { revalidate: 300, tags: ["catalog"] },
  });
  if (!res.ok) throw new Error(`catalog ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

export async function getCatalog(): Promise<Catalog> {
  const [plansRaw, services] = await Promise.all([
    rest<Omit<Plan, "yearly_saving" | "yearly_saving_pct" | "services">[]>("plans?select=code,name_bn,name_en,monthly_price,yearly_price,currency,sort&is_active=eq.true&order=sort"),
    rest<Service[]>("services?select=code,name_bn,name_en,description_bn,description_en,category,activation_mode,monthly_price,yearly_price,currency,included_in_plans,icon,sort&is_active=eq.true&order=sort"),
  ]);
  const plans: Plan[] = plansRaw.map((p) => {
    const full = p.monthly_price * 12, saved = Math.max(full - p.yearly_price, 0);
    return { ...p, yearly_saving: saved, yearly_saving_pct: full ? Math.round((saved * 100) / full) : 0,
      services: services.filter((s) => s.included_in_plans.includes(p.code)).map((s) => s.code) };
  });
  const codes = plans.map((p) => p.code);
  const comparison = services.filter((s) => s.category !== "expert_service").map((s) => ({
    service: s.code, name_bn: s.name_bn, name_en: s.name_en, plans: Object.fromEntries(codes.map((c) => [c, s.included_in_plans.includes(c)])),
  }));
  return { plans, services, comparison, trial_days: 14, currency: "BDT" };
}
