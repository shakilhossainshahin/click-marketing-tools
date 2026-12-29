import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { getMessages } from "@/lib/i18n";

// Internal only (admin.<root>). Auth + platform_admin check arrive with the admin module.
export default function Admin() {
  const t = getMessages("en").admin;
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-6 text-white">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-10 backdrop-blur">
        <Logo light />
        <h1 className="mt-8 flex items-center gap-2 text-2xl font-bold"><ShieldCheck className="h-6 w-6 text-sky-300" />{t.title}</h1>
        <p className="mt-3 text-slate-400">{t.body}</p>
      </div>
    </main>
  );
}
