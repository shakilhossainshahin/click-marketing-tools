import { ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { getAdmin } from "@/lib/admin";

/** Admin console sign-in. Separate from agency/client logins: only the admin account gets in. */
export async function AdminGate({ email }: { email: string | null }) {
  const { problem } = email ? await getAdmin() : { problem: null };
  return (
    <AuthShell title="Admin console" sub="Platform owner sign-in. Agency and client accounts can't sign in here." perks={["Every agency, payment and ticket", "Plans, prices, coupons", "Voice AI, websites, setup & keys"]}>
      {email && (
        <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          {problem
            ? <p><b>Admin account recognised, but not activated.</b> <span className="text-slate-500">{problem}</span></p>
            : <p><b>{email}</b> <span className="text-slate-500">is a client account. Sign out, then sign in with the admin account.</span></p>}
          <div className="mt-3"><SignOutButton label="Sign out" to="/admin" /></div>
        </div>
      )}
      {!email && <p className="mb-5 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4 text-brand" />First sign-in sets the admin password.</p>}
      {!email && <AdminLoginForm />}
    </AuthShell>
  );
}
