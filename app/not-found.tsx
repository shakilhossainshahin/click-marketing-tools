import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";

/** Designed fallback for any unknown address. */
export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center p-5">
      <div className="card neon-ring w-full max-w-md p-10 text-center">
        <div className="flex justify-center"><Logo /></div>
        <Compass className="mx-auto mt-8 h-14 w-14 text-brand drop-shadow-[0_0_14px_var(--brand)]" />
        <h1 className="mt-5 text-2xl font-extrabold">পেজটি পাওয়া যায়নি · Page not found</h1>
        <p className="mt-3 text-slate-600">লিংকটি ভুল বা পুরোনো হতে পারে। The link may be wrong or out of date.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/bn" className="btn-primary"><ArrowLeft className="h-4 w-4" />হোম · Home</Link>
          <Link href="/bn/help" className="btn-ghost">হেল্প · Help</Link>
        </div>
      </div>
    </main>
  );
}
