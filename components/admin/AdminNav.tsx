"use client";
import {
  Bot, Briefcase, CheckSquare, CreditCard, Globe, Headset, Inbox, LayoutDashboard, Menu, Rocket, Settings, Store, X, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SignOutButton } from "@/components/portal/SignOutButton";

export type AdminSection = "overview" | "agencies" | "websites" | "enquiries" | "billing" | "catalog" | "voice" | "visa" | "support" | "system" | "settings";
type Item = { key: AdminSection; href: string; label: string; icon: LucideIcon };
export const ADMIN_GROUPS: { title: string; items: Item[] }[] = [
  { title: "", items: [{ key: "overview", href: "/admin", label: "Overview", icon: LayoutDashboard }] },
  { title: "Customers", items: [
    { key: "agencies", href: "/admin/agencies", label: "Agencies", icon: Briefcase },
    { key: "websites", href: "/admin/websites", label: "Agency websites", icon: Globe },
    { key: "enquiries", href: "/admin/enquiries", label: "Sales enquiries", icon: Inbox },
  ] },
  { title: "Revenue", items: [
    { key: "billing", href: "/admin/billing", label: "Billing & payments", icon: CreditCard },
    { key: "catalog", href: "/admin/catalog", label: "Plans & services", icon: Store },
  ] },
  { title: "Products", items: [
    { key: "voice", href: "/admin/voice", label: "Voice AI", icon: Bot },
    { key: "visa", href: "/admin/visa", label: "Visa check", icon: CheckSquare },
  ] },
  { title: "Operations", items: [{ key: "support", href: "/admin/support", label: "Support tickets", icon: Headset }] },
  { title: "Platform", items: [
    { key: "system", href: "/admin/system", label: "Setup & environment", icon: Rocket },
    { key: "settings", href: "/admin/settings", label: "Settings", icon: Settings },
  ] },
];

/** Grouped admin menu (sidebar + phone drawer). */
export function AdminNavList({ active, badges = {} }: { active: AdminSection; badges?: Partial<Record<AdminSection, number>> }) {
  return (
    <nav className="space-y-5 pt-2" aria-label="Admin">
      {ADMIN_GROUPS.map((g) => (
        <div key={g.title || "home"}>
          {g.title && <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{g.title}</p>}
          <div className="space-y-1">
            {g.items.map((n) => (
              <Link key={n.key} href={n.href} data-active={n.key === active} className="side-link">
                <n.icon className="h-[18px] w-[18px]" />{n.label}
                {!!badges[n.key] && <span className="badge badge-lock ml-auto">{badges[n.key]}</span>}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

/** Phone/tablet: menu button + slide-in drawer. Closes on navigation. */
export function AdminMobileNav({ active, badges, email }: { active: AdminSection; badges?: Partial<Record<AdminSection, number>>; email: string | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost !p-2 lg:hidden" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="absolute inset-y-0 left-0 flex w-[84%] max-w-xs flex-col border-r border-[var(--line)] bg-[var(--panel)] shadow-2xl animate-fade-up">
            <div className="flex h-16 items-center justify-between px-5">
              <b className="text-sm">Super admin</b>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost !p-2" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <form action="/admin/agencies" className="px-4 pb-2"><input name="q" placeholder="Search agencies…" className="field-input !py-2 text-sm" /></form>
            <div className="flex-1 overflow-y-auto px-3 pb-4"><AdminNavList active={active} badges={badges} /></div>
            <div className="border-t border-[var(--line)] p-3"><p className="truncate px-3 pb-1 text-xs text-slate-500">{email}</p><SignOutButton label="Sign out" to="/admin" /></div>
          </div>
        </div>
      )}
    </>
  );
}
