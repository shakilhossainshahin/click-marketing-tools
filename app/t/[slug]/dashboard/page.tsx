import { ArrowUpRight, CheckCircle2, Circle, FileText, Inbox, TrendingUp, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/portal/PortalShell";
import { QuickLead } from "@/components/portal/QuickLead";
import { SampleDataButton } from "@/components/portal/SampleDataButton";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { getAuthText } from "@/lib/authText";
import { formatMoney } from "@/lib/money";
import { getMember, getTenant, portalBase, STAFF_ROLES } from "@/lib/portal";
import { themeVars } from "@/lib/theme";

export const dynamic = "force-dynamic";

const STAGES = ["enquiry", "documents", "medical", "submitted", "visa", "ticket", "departed"] as const;
const STAGE_LABEL: Record<string, [string, string]> = {
  enquiry: ["জিজ্ঞাসা", "Enquiry"], documents: ["ডকুমেন্ট", "Documents"], medical: ["মেডিকেল", "Medical"], submitted: ["জমা", "Submitted"],
  visa: ["ভিসা", "Visa"], ticket: ["টিকেট", "Ticket"], departed: ["ফ্লাইট", "Departed"], completed: ["সম্পন্ন", "Completed"], cancelled: ["বাতিল", "Cancelled"],
};
const ONBOARDING: Record<string, [string, string]> = {
  profile: ["এজেন্সি প্রোফাইল", "Agency profile"], branding: ["লোগো ও রং", "Logo & colours"], invite_staff: ["স্টাফ যোগ", "Invite staff"],
  install_app: ["অ্যাপ ইনস্টল", "Install the app"], choose_plan: ["প্ল্যান বাছাই", "Choose a plan"], first_lead: ["প্রথম লিড", "First lead"], payment_method: ["পেমেন্ট মেথড", "Payment method"],
};

export default async function Dashboard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getTenant(slug);
  if (!tenant) return <TenantNotFound slug={slug} />;
  const base = await portalBase(slug);
  const { sb, user, role } = await getMember(tenant.id);
  if (!user) redirect(`${base}/login`);
  const locale = tenant.locale_default;
  const bn = locale === "bn";
  const L = (k: [string, string]) => (bn ? k[0] : k[1]);

  if (!role) {
    const t = getAuthText(locale);
    return (
      <main lang={locale} style={themeVars({ brand: tenant.brand_primary, brand2: tenant.brand_secondary })} className="flex min-h-dvh items-center justify-center bg-slate-50 p-5">
        <div className="card w-full max-w-md p-8 text-center">
          <h1 className="text-xl font-bold">{t.noAccess}</h1>
          <p className="mt-2 text-slate-600">{t.noAccessSub}</p>
          <div className="mt-6 flex flex-col gap-3">
            {tenant.allow_client_signup && <Link href={`${base}/signup`} className="btn-primary">{t.joinAsClient}</Link>}
            <SignOutButton label={t.signOut} to={base || "/"} />
          </div>
        </div>
      </main>
    );
  }

  const { data: profile } = await sb.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle();
  const userName = profile?.full_name || user.email || "";
  const shell = (children: React.ReactNode) => (
    <PortalShell tenant={tenant} base={base} role={role} userName={userName} locale={locale}>{children}</PortalShell>
  );

  if (STAFF_ROLES.includes(role)) {
    const [{ data: stats }, { data: leads }, { data: files }, { data: steps }, { data: sub }] = await Promise.all([
      sb.rpc("dashboard_stats", { p_tenant: tenant.id }),
      sb.from("crm_leads").select("id,full_name,phone,interested_country,status,created_at").eq("tenant_id", tenant.id).order("created_at", { ascending: false }).limit(6),
      sb.from("applications").select("id,file_no,destination_country,stage,clients(full_name)").eq("tenant_id", tenant.id).eq("status", "open").order("updated_at", { ascending: false }).limit(6),
      sb.from("onboarding_progress").select("step_key,completed_at").eq("tenant_id", tenant.id),
      sb.from("subscriptions").select("plan_code,status,current_period_end").eq("tenant_id", tenant.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const s = (stats ?? {}) as Record<string, number> & { pipeline?: Record<string, number> };
    const kpis: [LucideIcon, string, string, string][] = [
      [Inbox, bn ? "আজকের লিড" : "Leads today", String(s.leads_today ?? 0), bn ? `${s.leads_open ?? 0}টি খোলা` : `${s.leads_open ?? 0} open`],
      [FileText, bn ? "চলমান ফাইল" : "Open files", String(s.files_open ?? 0), bn ? `${s.clients ?? 0} ক্লায়েন্ট` : `${s.clients ?? 0} clients`],
      [Wallet, bn ? "এ মাসের আদায়" : "Collected this month", formatMoney(s.revenue_month ?? 0, "BDT", locale), bn ? "সব পেমেন্ট" : "All payments"],
      [TrendingUp, bn ? "বাকি কাজ" : "Pending tasks", String(s.tasks_pending ?? 0), bn ? "টাস্ক" : "Tasks"],
    ];
    const done = (steps ?? []).filter((x) => x.completed_at).length, total = (steps ?? []).length || 7;
    const pct = Math.round((done / total) * 100);
    const maxPipe = Math.max(1, ...Object.values(s.pipeline ?? {}));
    return shell(
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">{tenant.name}</p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{bn ? `শুভেচ্ছা, ${userName.split(" ")[0]}` : `Hello, ${userName.split(" ")[0]}`} 👋</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {!s.clients && ["tenant_owner", "tenant_admin"].includes(role) && <SampleDataButton tenantId={tenant.id} bn={bn} />}
            <QuickLead tenantId={tenant.id} bn={bn} />
          </div>
        </div>

        {sub && (
          <div className="card neon-ring flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-slate-500">{bn ? "আপনার প্ল্যান" : "Your plan"}</p>
              <p className="text-gradient text-lg font-bold capitalize">{sub.plan_code} · {sub.status === "trialing" ? (bn ? "ফ্রি ট্রায়াল" : "Free trial") : sub.status}</p>
            </div>
            <p className="text-sm text-slate-600">{bn ? "মেয়াদ" : "Renews"}: {new Date(sub.current_period_end).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {kpis.map(([I, label, value, sub2]) => (
            <div key={label} className="card card-hover p-4 sm:p-5">
              <div className="flex items-center justify-between"><p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand shadow-[0_0_20px_-6px_var(--brand)]"><I className="h-[18px] w-[18px]" /></span></div>
              <p className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{sub2}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <section id="leads" className="card scroll-mt-24 p-5 xl:col-span-2">
            <div className="flex items-center justify-between"><h2 className="font-bold">{bn ? "সাম্প্রতিক লিড" : "Recent leads"}</h2><Link href={`${base}/leads`} className="text-sm font-semibold text-brand">{bn ? "সব দেখুন" : "View all"}</Link></div>
            {leads?.length ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {leads.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand">{l.full_name[0]}</span>
                      <div className="min-w-0"><p className="truncate font-semibold">{l.full_name}</p><p className="truncate text-xs text-slate-500">{[l.phone, l.interested_country].filter(Boolean).join(" · ") || "—"}</p></div>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-600">{l.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-8 text-center">
                <Inbox className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 font-semibold">{bn ? "এখনো কোনো লিড নেই" : "No leads yet"}</p>
                <p className="mt-1 text-sm text-slate-500">{bn ? "উপরের \"নতুন লিড\" দিয়ে প্রথম লিড যোগ করুন।" : "Add your first lead with \"New lead\" above."}</p>
              </div>
            )}
          </section>

          <section className="card p-5">
            <div className="flex items-center justify-between"><h2 className="font-bold">{bn ? "শুরু করার চেকলিস্ট" : "Getting started"}</h2><span className="text-sm font-bold text-brand">{pct}%</span></div>
            <div className="mt-3 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand shadow-[0_0_12px_var(--brand)] transition-all" style={{ width: `${pct}%` }} /></div>
            <ul className="mt-4 space-y-2.5">
              {(steps ?? []).map((x) => (
                <li key={x.step_key} className="flex items-center gap-3 text-sm">
                  {x.completed_at ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <Circle className="h-5 w-5 text-slate-300" />}
                  <span className={x.completed_at ? "text-slate-400 line-through" : ""}>{L(ONBOARDING[x.step_key] ?? [x.step_key, x.step_key])}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <section id="files" className="card scroll-mt-24 p-5 xl:col-span-2">
            <div className="flex items-center justify-between"><h2 className="font-bold">{bn ? "চলমান ভিসা ফাইল" : "Open visa files"}</h2><Link href={`${base}/files`} className="text-sm font-semibold text-brand">{bn ? "সব দেখুন" : "View all"}</Link></div>
            {files?.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="text-xs text-slate-500"><tr><th className="pb-2 font-medium">{bn ? "ফাইল" : "File"}</th><th className="pb-2 font-medium">{bn ? "ক্লায়েন্ট" : "Client"}</th><th className="pb-2 font-medium">{bn ? "দেশ" : "Country"}</th><th className="pb-2 font-medium">{bn ? "ধাপ" : "Stage"}</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {files.map((f) => (
                      <tr key={f.id}><td className="py-2.5 font-mono text-xs">{f.file_no}</td><td className="py-2.5 font-medium">{(f.clients as unknown as { full_name: string } | null)?.full_name}</td><td className="py-2.5">{f.destination_country}</td>
                        <td className="py-2.5"><span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">{L(STAGE_LABEL[f.stage])}</span></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">{bn ? "কোনো চলমান ফাইল নেই।" : "No open files yet."}</p>}
          </section>
          <section className="card p-5">
            <h2 className="font-bold">{bn ? "ভিসা পাইপলাইন" : "Visa pipeline"}</h2>
            <ul className="mt-4 space-y-3">
              {STAGES.map((st) => {
                const n = s.pipeline?.[st] ?? 0;
                return (
                  <li key={st}>
                    <div className="flex justify-between text-sm"><span>{L(STAGE_LABEL[st])}</span><span className="font-semibold">{n}</span></div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${(n / maxPipe) * 100}%`, backgroundImage: "linear-gradient(90deg,var(--brand),var(--brand-2))" }} /></div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    );
  }

  // ---------- client (customer) view ----------
  const [{ data: apps }, { data: docs }, { data: pays }] = await Promise.all([
    sb.from("applications").select("id,file_no,destination_country,visa_type,stage,status,total_fee,currency,application_events(note,stage,created_at)").eq("tenant_id", tenant.id).order("created_at", { ascending: false }),
    sb.from("client_documents").select("id,doc_type,status,expires_at").eq("tenant_id", tenant.id),
    sb.from("client_payments").select("id,amount,currency,method,paid_at").eq("tenant_id", tenant.id).order("paid_at", { ascending: false }),
  ]);
  const paid = (pays ?? []).reduce((a, p) => a + p.amount, 0);
  return shell(
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-sm font-medium text-slate-500">{tenant.name}</p>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{bn ? `স্বাগতম, ${userName.split(" ")[0]}` : `Welcome, ${userName.split(" ")[0]}`} 👋</h1>
      </div>
      {apps?.length ? apps.map((a) => {
        const idx = Math.max(0, STAGES.indexOf(a.stage as (typeof STAGES)[number]));
        const events = ((a.application_events ?? []) as { note: string; stage: string; created_at: string }[]).sort((x, y) => y.created_at.localeCompare(x.created_at));
        return (
          <section key={a.id} className="card overflow-hidden">
            <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between" style={{ backgroundImage: "linear-gradient(135deg,var(--brand),var(--brand-2))" }}>
              <div className="text-white"><p className="font-mono text-xs text-white/75">{a.file_no}</p><p className="text-lg font-bold">{a.destination_country}{a.visa_type ? ` · ${a.visa_type}` : ""}</p></div>
              <span className="w-fit rounded-full bg-white/20 px-3 py-1 text-sm font-semibold text-white">{L(STAGE_LABEL[a.stage])}</span>
            </div>
            <div className="p-5">
              <ol className="grid grid-cols-7 gap-1">
                {STAGES.map((st, i) => (
                  <li key={st} className="text-center">
                    <div className={`mx-auto h-2 rounded-full ${i <= idx ? "bg-brand" : "bg-slate-200"}`} />
                    <p className={`mt-2 hidden text-[11px] sm:block ${i <= idx ? "font-semibold text-brand" : "text-slate-400"}`}>{L(STAGE_LABEL[st])}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-sm text-slate-500 sm:hidden">{bn ? "ধাপ" : "Step"} {idx + 1}/{STAGES.length}</p>
              {events.length > 0 && (
                <ul className="mt-5 space-y-3 border-l-2 border-slate-100 pl-4">
                  {events.slice(0, 5).map((e, i) => (
                    <li key={i} className="relative text-sm"><span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand" />
                      <p className="font-medium">{e.note}</p><p className="text-xs text-slate-500">{new Date(e.created_at).toLocaleDateString(bn ? "bn-BD" : "en-GB")}</p></li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      }) : (
        <div className="card p-8 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-4 text-lg font-bold">{bn ? "আপনার অ্যাকাউন্ট তৈরি হয়েছে" : "Your account is ready"}</p>
          <p className="mx-auto mt-2 max-w-sm text-slate-600">{bn ? `${tenant.name} আপনার ফাইল খুললে এখানে প্রতিটি ধাপ দেখতে পাবেন।` : `When ${tenant.name} opens your file, you'll follow every step here.`}</p>
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <section id="documents" className="card scroll-mt-24 p-5">
          <h2 className="font-bold">{bn ? "ডকুমেন্ট" : "Documents"}</h2>
          {docs?.length ? <ul className="mt-3 divide-y divide-slate-100">{docs.map((d) => <li key={d.id} className="flex justify-between py-2.5 text-sm"><span className="capitalize">{d.doc_type.replace(/_/g, " ")}</span><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize">{d.status}</span></li>)}</ul>
            : <p className="mt-3 text-sm text-slate-500">{bn ? "এখনো কোনো ডকুমেন্ট চাওয়া হয়নি।" : "No documents requested yet."}</p>}
        </section>
        <section id="payments" className="card scroll-mt-24 p-5">
          <div className="flex items-center justify-between"><h2 className="font-bold">{bn ? "পেমেন্ট" : "Payments"}</h2><ArrowUpRight className="h-5 w-5 text-slate-400" /></div>
          <p className="mt-2 text-2xl font-extrabold">{formatMoney(paid, "BDT", locale)}</p>
          <p className="text-xs text-slate-500">{bn ? "মোট পরিশোধ" : "Total paid"}</p>
          {!!pays?.length && <ul className="mt-3 divide-y divide-slate-100">{pays.slice(0, 5).map((p) => <li key={p.id} className="flex justify-between py-2 text-sm"><span className="capitalize">{p.method}</span><span className="font-semibold">{formatMoney(p.amount, p.currency, locale)}</span></li>)}</ul>}
        </section>
      </div>
    </div>
  );
}
