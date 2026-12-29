import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

/** Split auth layout: brand panel (desktop) + form card. Mobile-first: on phones the form fills the screen. */
export function AuthShell({ title, sub, perks, children, footer, home = "/", brand }: {
  title: string; sub: string; perks: string[]; children: React.ReactNode; footer?: React.ReactNode; home?: string;
  brand?: { name: string; initials: string; logo?: string | null };
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between" style={{ backgroundImage: "linear-gradient(150deg,color-mix(in oklab,var(--brand) 55%,#120700),color-mix(in oklab,var(--accent) 35%,#07060a))" }}>
        <Link href={home} className="relative">
          {brand ? (
            <span className="flex items-center gap-3">
              {brand.logo ? <img src={brand.logo} alt="" className="h-10 w-10 rounded-xl bg-[var(--tint)] object-contain p-1" />
                : <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--tint-2)] font-bold">{brand.initials}</span>}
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
      <main className="flex flex-col">
        <div className="flex items-center justify-between px-5 py-4">
          <Link href={home} className="lg:invisible">{brand ? <span className="font-bold">{brand.name}</span> : <Logo />}</Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-4 sm:items-center sm:px-8">
          <div className="card w-full max-w-md animate-fade-up p-6 sm:p-8">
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
      {error ? <span className="mt-1.5 block text-xs font-medium text-red-300">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export const inputCls = "field-input disabled:opacity-60";

export function Alert({ kind = "error", children }: { kind?: "error" | "info" | "success"; children: React.ReactNode }) {
  const cls = kind === "error" ? "bg-red-500/10 text-red-300 ring-red-400/30" : kind === "success" ? "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30" : "bg-brand-soft text-brand ring-transparent";
  return <div role="alert" className={`rounded-xl px-4 py-3 text-sm ring-1 ${cls}`}>{children}</div>;
}
