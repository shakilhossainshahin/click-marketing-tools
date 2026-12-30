import {
  Bell, Briefcase, Sparkles, CreditCard, Globe, Headset, History, Lock, Megaphone, Phone, PhoneCall, Plug, Store, User, Calculator, CheckSquare, FileText, Folder, Inbox, LayoutDashboard, LayoutGrid, Network, Percent, Plane,
  Receipt, Settings, Users, Wallet, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { AiWidget } from "@/components/portal/AiWidget";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { CLIENT_NAV, STAFF_NAV, type NavKey } from "@/lib/modules";
import { getPortal, type PortalTenant } from "@/lib/portal";
import { themeVars } from "@/lib/theme";

const ICONS: Record<string, LucideIcon> = {
  layout: LayoutDashboard, inbox: Inbox, users: Users, "file-text": FileText, folder: Folder, wallet: Wallet, plane: Plane, network: Network,
  percent: Percent, "check-square": CheckSquare, receipt: Receipt, calculator: Calculator, briefcase: Briefcase, settings: Settings,
  store: Store, "credit-card": CreditCard, bell: Bell, user: User, globe: Globe, plug: Plug, "phone-call": PhoneCall, history: History, sparkles: Sparkles, headset: Headset, megaphone: Megaphone, phone: Phone,
};
export const navHref = (base: string, key: string) => `${base}/${key}`;

/**
 * Mobile-first portal frame: glass top bar + floating bottom tab bar on phones, glass sidebar from lg up.
 * Every module in the sidebar is live (no "soon" items). Colours follow the agency's brand.
 */
export async function PortalShell({ tenant, base, role, userName, locale, active = "dashboard", children }: {
  tenant: PortalTenant; base: string; role: string; userName: string; locale: string; active?: NavKey; children: React.ReactNode;
}) {
  const bn = locale === "bn";
  const staff = ["tenant_owner", "tenant_admin", "staff"].includes(role);
  const { ctx } = await getPortal(tenant.slug);
  const locked = new Set(staff ? ctx?.locked ?? [] : []);
  const unread = ctx?.unread ?? 0;
  const planOf = (k: string) => { const p = ctx?.unlock?.[k]?.plans?.[0]; return p ? p[0].toUpperCase() + p.slice(1) : bn ? "অ্যাড-অন" : "Add-on"; };
  const nav = (staff ? STAFF_NAV : CLIENT_NAV).map((n) => ({ key: n.key, label: bn ? n.label[0] : n.label[1], icon: ICONS[n.icon] ?? LayoutDashboard, locked: locked.has(n.key as string) }));
  const tabs = staff
    ? [nav[0], nav.find((n) => n.key === "leads")!, nav.find((n) => n.key === "files")!, nav.find((n) => n.key === "payments")!,
       { key: "more" as NavKey, label: bn ? "আরও" : "More", icon: LayoutGrid, locked: false }]
    : nav.slice(0, 5);
  const initials = tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const Brand = (
    <Link href={navHref(base, "dashboard")} className="flex min-w-0 items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {tenant.logo_url ? <img src={tenant.logo_url} alt="" className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-[0_0_20px_-6px_var(--brand)]" />
        : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-[var(--on-brand)]" style={{ backgroundImage: "linear-gradient(135deg,var(--brand-2),var(--brand),var(--accent))" }}>{initials}</span>}
      <span className="truncate font-bold">{tenant.name}</span>
    </Link>
  );
  const moreActive = active !== "dashboard" && !tabs.some((t) => t.key === active);
  return (
    <div lang={locale} style={themeVars({ brand: tenant.brand_primary, brand2: tenant.brand_secondary })} className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--line)] bg-[var(--chrome)] backdrop-blur-2xl lg:flex">
        <div className="flex h-16 items-center px-5">{Brand}</div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {nav.map((n) => (
            <Link key={n.key} href={navHref(base, n.key)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${n.key === active ? "bg-brand-soft text-brand shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--brand)_35%,transparent),0_0_24px_-10px_var(--brand)]" : "text-slate-600 hover:bg-[var(--tint)] hover:text-ink"}`}>
              <n.icon className="h-[18px] w-[18px]" />{n.label}
              {n.locked && <span className="ml-auto flex items-center gap-1 rounded-full bg-[var(--tint-2)] px-2 py-0.5 text-[10px] font-semibold text-slate-500"><Lock className="h-3 w-3" />{planOf(n.key as string)}</span>}
            </Link>
          ))}
        </nav>
        <div className="border-t border-[var(--line)] p-3">
          <div className="mb-1 flex items-center gap-3 px-3 py-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">{userName.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{userName}</span><span className="block text-xs capitalize text-slate-500">{role.replace("tenant_", "").replace("_", " ")}</span></span>
          </div>
          <SignOutButton label={bn ? "লগআউট" : "Sign out"} to={base || "/"} />
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--chrome)] backdrop-blur-2xl lg:ml-64">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="min-w-0 lg:hidden">{Brand}</div>
          <div className="hidden text-sm text-slate-500 lg:block">{bn ? "স্বাগতম" : "Welcome"}, <span className="font-semibold text-ink">{userName}</span></div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link href={navHref(base, "notifications")} className="relative rounded-lg p-2 text-slate-500 hover:bg-[var(--tint-2)]" aria-label="Notifications"><Bell className="h-5 w-5" />{!!unread && <span className="glow-dot absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-[var(--on-brand)]">{unread > 9 ? "9+" : unread}</span>}</Link>
            <span className="lg:hidden"><SignOutButton compact label={bn ? "লগআউট" : "Sign out"} to={base || "/"} /></span>
          </div>
        </div>
      </header>

      <main className="px-4 pb-32 pt-6 sm:px-6 lg:ml-64 lg:pb-12">{children}</main>

      <AiWidget slug={tenant.slug} base={base} bn={bn} staff={staff} canTrain={["tenant_owner", "tenant_admin"].includes(role)} />

      <nav className="fixed inset-x-3 bottom-3 z-30 rounded-3xl border border-[var(--line)] bg-[var(--panel)] pb-[env(safe-area-inset-bottom)] shadow-[0_20px_50px_-15px_rgba(0,0,0,.9)] backdrop-blur-2xl lg:hidden">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0,1fr))` }}>
          {tabs.map((n) => {
            const on = n.key === active || (n.key === "more" && moreActive);
            return (
              <Link key={n.key} href={navHref(base, n.key)} className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${on ? "text-brand" : "text-slate-500"}`}>
                {n.locked && <Lock className="absolute right-[calc(50%-18px)] top-1.5 h-3 w-3 text-brand" />}
                <n.icon className={`h-5 w-5 ${on ? "drop-shadow-[0_0_8px_var(--brand)]" : ""} ${n.locked ? "opacity-60" : ""}`} />{n.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
