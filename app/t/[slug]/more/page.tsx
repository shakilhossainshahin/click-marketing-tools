import { Sparkles, Bell, Briefcase, Calculator, CheckSquare, CreditCard, FileText, Folder, Globe, History, Inbox, LayoutDashboard, Network, Percent, PhoneCall, Plane, Plug, Receipt, Settings, Store, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { STAFF_NAV } from "@/lib/modules";
import { requirePortal } from "@/lib/portal";

export const dynamic = "force-dynamic";
const ICONS: Record<string, LucideIcon> = { layout: LayoutDashboard, inbox: Inbox, users: Users, "file-text": FileText, folder: Folder, wallet: Wallet, plane: Plane, network: Network, percent: Percent, "check-square": CheckSquare, receipt: Receipt, calculator: Calculator, briefcase: Briefcase, settings: Settings, store: Store, "credit-card": CreditCard, bell: Bell, globe: Globe, plug: Plug, "phone-call": PhoneCall, history: History, sparkles: Sparkles };

/** Phone menu: every module as a glass tile. */
export default async function More({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  return (
    <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="more">
      <h1 className="text-2xl font-extrabold">{bn ? "সব মডিউল" : "All modules"}</h1>
      <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {STAFF_NAV.map((n) => { const I = ICONS[n.icon] ?? LayoutDashboard; return (
          <Link key={n.key} href={`${ctx.base}/${n.key}`} className="card card-hover flex flex-col items-center gap-2 p-4 text-center text-xs font-semibold">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand shadow-[0_0_20px_-6px_var(--brand)]"><I className="h-5 w-5" /></span>
            {bn ? n.label[0] : n.label[1]}
          </Link>); })}
      </div>
    </PortalShell>
  );
}
