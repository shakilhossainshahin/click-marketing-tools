import { headers } from "next/headers";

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

/**
 * Where the Python API lives. At request time we call the same site the visitor is on
 * (works for production, previews and custom domains). PY_API_URL overrides it; locally it's :8000.
 * Never called at build time: pages that use it are rendered per request.
 */
async function baseUrl(): Promise<string> {
  if (process.env.PY_API_URL) return process.env.PY_API_URL;
  if (process.env.NODE_ENV === "development") return "http://127.0.0.1:8000";
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const hostname = (host ?? "").split(":")[0];
  const local = !hostname || hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1";
  if (host && !local) {
    return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  }
  return process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://127.0.0.1:8000";
}

async function get<T>(path: string, revalidate = 60): Promise<T> {
  const url = `${await baseUrl()}/api/py${path}`;
  const init: RequestInit & { next?: { revalidate: number } } = { next: { revalidate }, headers: {} };
  // Lets server-side calls through Vercel Deployment Protection on preview URLs (optional env var).
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) {
    (init.headers as Record<string, string>)["x-vercel-protection-bypass"] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  }
  const res = await fetch(url, init);
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.includes("application/json")) {
    throw new Error(`API ${path} returned ${res.status} ${type || "no content-type"} from ${url}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  catalog: () => get<Catalog>("/catalog"),
  resolveTenant: (host: string) => get<TenantResolution>(`/tenant/resolve?host=${encodeURIComponent(host)}`, 30),
};
