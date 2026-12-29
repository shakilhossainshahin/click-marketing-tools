import { Bell, Bot, Briefcase, FileText, LayoutDashboard, Network, Settings, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { themeVars } from "@/lib/theme";
import type { PortalTenant } from "@/lib/portal";

type NavItem = { label: string; href: string; icon: LucideIcon; active?: boolean; soon?: boolean };

/**
 * Mobile-first portal frame: top bar + bottom tab bar on phones, collapsible sidebar from lg up.
 * All colours come from the agency's brand.
 */
export function PortalShell({ tenant, base, role, userName, locale, children }: {
  tenant: PortalTenant; base: string; role: string; userName: string; locale: string; children: React.ReactNode;
}) {
  const bn = locale === "bn";
  const staff = ["tenant_owner", "tenant_admin", "staff"].includes(role);
  const nav: NavItem[] = staff ? [
    { label: bn ? "ড্যাশবোর্ড" : "Dashboard", href: `${base}/dashboard`, icon: LayoutDashboard, active: true },
    { label: bn ? "লিড" : "Leads", href: `${base}/dashboard#leads`, icon: Users },
    { label: bn ? "ভিসা ফাইল" : "Visa files", href: `${base}/dashboard#files`, icon: FileText },
    { label: bn ? "পেমেন্ট" : "Payments", href: `${base}/dashboard#payments`, icon: Wallet, soon: true },
    { label: bn ? "সাব-এজেন্ট" : "Sub-agents", href: `${base}/dashboard`, icon: Network, soon: true },
    { label: bn ? "স্টাফ" : "Staff", href: `${base}/dashboard`, icon: Briefcase, soon: true },
    { label: bn ? "সেটিংস" : "Settings", href: `${base}/dashboard`, icon: Settings, soon: true },
  ] : [
    { label: bn ? "আমার ফাইল" : "My files", href: `${base}/dashboard`, icon: LayoutDashboard, active: true },
    { label: bn ? "ডকুমেন্ট" : "Documents", href: `${base}/dashboard#documents`, icon: FileText },
    { label: bn ? "পেমেন্ট" : "Payments", href: `${base}/dashboard#payments`, icon: Wallet },
  ];
  const initials = tenant.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const Brand = (
    <span className="flex min-w-0 items-center gap-2.5">
      {tenant.logo_url ? <img src={tenant.logo_url} alt="" className="h-9 w-9 shrink-0 rounded-xl object-contain" />
        : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ backgroundImage: "linear-gradient(135deg,var(--brand),var(--brand-2))" }}>{initials}</span>}
      <span className="truncate font-bold">{tenant.name}</span>
    </span>
  );
  return (
    <div lang={locale} style={themeVars({ brand: tenant.brand_primary, brand2: tenant.brand_secondary })} className="min-h-dvh">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-black/30 backdrop-blur-2xl lg:flex">
        <div className="flex h-16 items-center px-5">{Brand}</div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {nav.map((n) => (
            <Link key={n.label} href={n.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${n.active ? "bg-brand-soft text-brand shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--brand)_35%,transparent),0_0_24px_-10px_var(--brand)]" : "text-slate-600 hover:bg-slate-100"}`}>
              <n.icon className="h-[18px] w-[18px]" />{n.label}
              {n.soon && <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-400">{bn ? "শীঘ্রই" : "Soon"}</span>}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-100 p-3">
          <div className="mb-2 flex items-center gap-3 px-3 py-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-600">{userName.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{userName}</span><span className="block text-xs text-slate-500">{role.replace("tenant_", "")}</span></span>
          </div>
          <SignOutButton label={bn ? "লগআউট" : "Sign out"} to={base || "/"} />
        </div>
      </aside>

      {/* top bar */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#08070c]/55 backdrop-blur-2xl lg:ml-64">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="lg:hidden">{Brand}</div>
          <div className="hidden text-sm text-slate-500 lg:block">{bn ? "স্বাগতম" : "Welcome"}, <span className="font-semibold text-ink">{userName}</span></div>
          <div className="flex items-center gap-1">
            <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="AI Guide"><Bot className="h-5 w-5" /></button>
            <button className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications"><Bell className="h-5 w-5" /><span className="glow-dot absolute right-2 top-2 h-2 w-2 rounded-full bg-brand" /></button>
            <span className="lg:hidden"><SignOutButton compact label={bn ? "লগআউট" : "Sign out"} to={base || "/"} /></span>
          </div>
        </div>
      </header>

      <main className="px-4 pb-28 pt-6 sm:px-6 lg:ml-64 lg:pb-12">{children}</main>

      {/* mobile bottom tab bar */}
      <nav className="fixed inset-x-3 bottom-3 z-30 rounded-3xl border border-white/12 bg-[#0c0a12]/70 pb-[env(safe-area-inset-bottom)] shadow-[0_20px_50px_-15px_rgba(0,0,0,.9)] backdrop-blur-2xl lg:hidden">
        <div className="grid grid-cols-4">
          {nav.slice(0, 4).map((n) => (
            <Link key={n.label} href={n.href} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${n.active ? "text-brand" : "text-slate-500"}`}>
              <n.icon className="h-5 w-5" />{n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
