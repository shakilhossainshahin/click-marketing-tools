import { Briefcase, CheckSquare, CreditCard, Headset, Inbox, LayoutDashboard, Settings, ShieldCheck, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export type AdminSection = "overview" | "agencies" | "billing" | "catalog" | "support" | "visa" | "enquiries" | "settings";
const NAV: { key: AdminSection; href: string; label: string; icon: LucideIcon }[] = [
  { key: "overview", href: "/admin", label: "Overview", icon: LayoutDashboard },
  { key: "agencies", href: "/admin/agencies", label: "Agencies", icon: Briefcase },
  { key: "billing", href: "/admin/billing", label: "Billing & payments", icon: CreditCard },
  { key: "catalog", href: "/admin/catalog", label: "Plans & services", icon: Store },
  { key: "support", href: "/admin/support", label: "Support tickets", icon: Headset },
  { key: "visa", href: "/admin/visa", label: "Visa check", icon: CheckSquare },
  { key: "enquiries", href: "/admin/enquiries", label: "Website enquiries", icon: Inbox },
  { key: "settings", href: "/admin/settings", label: "Settings", icon: Settings },
];

/** Super admin frame: glass sidebar on desktop, scrollable section chips on phones. */
export function AdminShell({ active, email, title, sub, actions, badges = {}, children }: {
  active: AdminSection; email: string | null; title: string; sub?: string; actions?: React.ReactNode;
  badges?: Partial<Record<AdminSection, number>>; children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--line)] bg-[var(--chrome)] backdrop-blur-2xl lg:flex">
        <div className="flex h-16 items-center px-5"><Link href="/admin"><Logo /></Link></div>
        <div className="px-5 pb-1"><span className="eyebrow"><ShieldCheck className="h-3.5 w-3.5" />Super admin</span></div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV.map((n) => (
            <Link key={n.key} href={n.href} data-active={n.key === active} className="side-link">
              <n.icon className="h-[18px] w-[18px]" />{n.label}
              {!!badges[n.key] && <span className="badge badge-lock ml-auto">{badges[n.key]}</span>}
            </Link>
          ))}
        </nav>
        <div className="border-t border-[var(--line)] p-3">
          <p className="truncate px-3 pb-1 text-xs text-slate-500">{email}</p>
          <SignOutButton label="Sign out" to="/admin" />
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--chrome)] backdrop-blur-2xl lg:ml-64">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/admin" className="lg:hidden"><Logo /></Link>
          <span className="hidden text-sm text-slate-500 lg:block">Click Marketing Tools · <b className="text-ink">Super admin</b></span>
          <span className="flex items-center gap-1">
            <ThemeToggle />
            <span className="lg:hidden"><SignOutButton compact label="Sign out" to="/admin" /></span>
          </span>
        </div>
        <nav className="flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden">
          {NAV.map((n) => (
            <Link key={n.key} href={n.href} className={`badge shrink-0 !px-3 !py-1.5 ${n.key === active ? "badge-lock" : "badge-muted"}`}>
              <n.icon className="h-3.5 w-3.5" />{n.label}{!!badges[n.key] && <b>· {badges[n.key]}</b>}
            </Link>
          ))}
        </nav>
      </header>

      <main className="px-4 pb-16 pt-6 sm:px-6 lg:ml-64 lg:pt-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 animate-fade-up">
            <div className="min-w-0">
              <h1 className="h-title">{title}</h1>
              {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
            </div>
            {actions}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
