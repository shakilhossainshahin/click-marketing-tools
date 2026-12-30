import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AdminMobileNav, AdminNavList, type AdminSection } from "@/components/admin/AdminNav";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export type { AdminSection } from "@/components/admin/AdminNav";

/**
 * Super admin frame. Desktop: fixed glass sidebar grouped by area (Customers, Revenue, Products, Operations, Platform)
 * + top bar with breadcrumb and agency search. Phone: top bar with a slide-in drawer holding the same grouped menu.
 */
export function AdminShell({ active, email, title, sub, actions, badges = {}, children }: {
  active: AdminSection; email: string | null; title: string; sub?: string; actions?: React.ReactNode;
  badges?: Partial<Record<AdminSection, number>>; children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-[var(--line)] bg-[var(--chrome)] backdrop-blur-2xl lg:flex">
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/admin"><Logo /></Link>
          <span className="badge badge-lock !px-2 !py-0.5 text-[10px]"><ShieldCheck className="h-3 w-3" />Admin</span>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4"><AdminNavList active={active} badges={badges} /></div>
        <div className="border-t border-[var(--line)] p-3">
          <div className="flex items-center gap-3 rounded-2xl bg-[var(--tint)] p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-sm font-bold text-brand">{(email ?? "A")[0].toUpperCase()}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{email}</span><span className="text-xs text-slate-500">Platform admin</span></span>
          </div>
          <div className="mt-2"><SignOutButton label="Sign out" to="/admin" /></div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--chrome)] backdrop-blur-2xl lg:ml-72">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <AdminMobileNav active={active} badges={badges} email={email} />
          <Link href="/admin" className="lg:hidden"><Logo /></Link>
          <nav className="hidden min-w-0 items-center gap-2 text-sm text-slate-500 lg:flex" aria-label="Breadcrumb">
            <Link href="/admin" className="hover:text-ink">Super admin</Link><span>/</span><b className="truncate text-ink">{title}</b>
          </nav>
          <form action="/admin/agencies" className="ml-auto hidden md:block">
            <input name="q" placeholder="Search agencies…" className="field-input !w-64 !py-2 text-sm" aria-label="Search agencies" />
          </form>
          <span className="ml-auto flex items-center gap-1 md:ml-0"><ThemeToggle /></span>
        </div>
      </header>

      <main className="px-4 pb-16 pt-6 sm:px-6 lg:ml-72 lg:pt-8">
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
