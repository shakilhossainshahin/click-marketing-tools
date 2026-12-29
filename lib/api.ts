// Typed client for the Python API. All dynamic data (catalogue, tenancy) comes from there.
export type Plan = {
  code: string; name_bn: string; name_en: string; monthly_price: number; yearly_price: number;
  currency: string; sort: number; yearly_saving: number; yearly_saving_pct: number; services: string[];
};
export type Service = {
  code: string; name_bn: string; name_en: string; description_bn: string; description_en: string;
  category: "module" | "addon" | "expert_service"; activation_mode: "instant" | "manual_review";
  monthly_price: number; yearly_price: number; currency: string; included_in_plans: string[]; icon: string | null; sort: number;
};
export type Catalog = {
  plans: Plan[]; services: Service[]; trial_days: number; currency: string;
  comparison: { service: string; name_bn: string; name_en: string; plans: Record<string, boolean> }[];
};
export type Tenant = {
  id: string; name: string; slug: string; status: string; logo_url: string | null;
  brand_primary: string; brand_secondary: string; locale_default: string;
};
export type TenantResolution = {
  surface: "marketing" | "admin" | "portal" | "custom_domain"; slug: string | null; found: boolean; tenant: Tenant | null;
};

function baseUrl(): string {
  if (process.env.PY_API_URL) return process.env.PY_API_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://127.0.0.1:8000";
}

async function get<T>(path: string, revalidate = 60): Promise<T> {
  const res = await fetch(`${baseUrl()}/api/py${path}`, { next: { revalidate } });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export const api = {
  catalog: () => get<Catalog>("/catalog"),
  resolveTenant: (host: string) => get<TenantResolution>(`/tenant/resolve?host=${encodeURIComponent(host)}`, 30),
};
