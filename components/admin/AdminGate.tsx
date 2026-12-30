import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/portal/SignOutButton";
import { getAuthText } from "@/lib/authText";

/** Shown on every admin page to anyone who isn't a signed-in platform admin. */
export function AdminGate({ email }: { email: string | null }) {
  if (!email) {
    return (
      <AuthShell title="Super admin" sub="Sign in with your platform admin account." perks={["Manage every agency", "Verify payments & services", "Plans, pricing & coupons"]}>
        <LoginForm t={getAuthText("en")} redirectTo="/admin" />
      </AuthShell>
    );
  }
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="card max-w-md p-10 text-center">
        <Logo />
        <h1 className="mt-6 text-xl font-bold">No admin access</h1>
        <p className="mt-2 text-slate-500">{email} isn&apos;t a platform admin.</p>
        <div className="mt-6"><SignOutButton label="Sign out" to="/admin" /></div>
      </div>
    </main>
  );
}
