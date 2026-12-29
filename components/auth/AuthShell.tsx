import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/Logo";

/** Split auth layout: brand panel (desktop) + form card. Mobile-first: on phones the form fills the screen. */
export function AuthShell({ title, sub, perks, children, footer, home = "/", brand }: {
  title: string; sub: string; perks: string[]; children: React.ReactNode; footer?: React.ReactNode; home?: string;
  brand?: { name: string; initials: string; logo?: string | null };
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between" style={{ backgroundImage: "linear-gradient(150deg,var(--brand),var(--brand-2))" }}>
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <Link href={home} className="relative">
          {brand ? (
            <span className="flex items-center gap-3">
              {brand.logo ? <img src={brand.logo} alt="" className="h-10 w-10 rounded-xl bg-white object-contain p-1" />
                : <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 font-bold">{brand.initials}</span>}
              <span className="text-lg font-bold">{brand.name}</span>
            </span>
          ) : <Logo light />}
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">{title}</h2>
          <ul className="mt-10 space-y-4">
            {perks.map((p) => <li key={p} className="flex items-center gap-3 text-white/90"><CheckCircle2 className="h-5 w-5 shrink-0 text-white" />{p}</li>)}
          </ul>
        </div>
        <p className="relative text-xs text-white/60">© {new Date().getFullYear()}</p>
      </aside>
      <main className="flex flex-col bg-white">
        <div className="flex items-center justify-between px-5 py-4 lg:hidden">
          <Link href={home}>{brand ? <span className="font-bold">{brand.name}</span> : <Logo />}</Link>
        </div>
        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-4 sm:items-center sm:px-8">
          <div className="w-full max-w-md animate-fade-up">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
            <p className="mt-2 text-slate-600">{sub}</p>
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 text-center text-sm text-slate-600">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: React.ReactNode; error?: string | null; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      <div className="mt-1.5">{children}</div>
      {error ? <span className="mt-1.5 block text-xs font-medium text-red-600">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export const inputCls = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[15px] outline-none transition placeholder:text-slate-400 focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_oklab,var(--brand)_15%,transparent)] disabled:bg-slate-50";

export function Alert({ kind = "error", children }: { kind?: "error" | "info" | "success"; children: React.ReactNode }) {
  const cls = kind === "error" ? "bg-red-50 text-red-700 ring-red-100" : kind === "success" ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : "bg-brand-soft text-brand ring-transparent";
  return <div role="alert" className={`rounded-xl px-4 py-3 text-sm ring-1 ${cls}`}>{children}</div>;
}
