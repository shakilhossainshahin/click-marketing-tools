"use client";
import { LogOut } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function SignOutButton({ label, to, compact = false }: { label: string; to: string; compact?: boolean }) {
  return (
    <button onClick={async () => { await supabaseBrowser().auth.signOut(); window.location.href = to || "/"; }}
      className={compact ? "rounded-lg p-2 text-slate-500 hover:bg-slate-100" : "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"} aria-label={label}>
      <LogOut className="h-[18px] w-[18px]" />{!compact && label}
    </button>
  );
}
