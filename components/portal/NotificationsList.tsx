"use client";
import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type N = { id: string; type: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };
/** Live notifications (Supabase Realtime) with mark-as-read. */
export function NotificationsList({ initial, tenantId, userId, base, bn }: { initial: N[]; tenantId: string; userId: string; base: string; bn: boolean }) {
  const sb = supabaseBrowser(); const router = useRouter(); const [items, setItems] = useState(initial);
  useEffect(() => {
    const ch = sb.channel(`n-${tenantId}-${userId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `tenant_id=eq.${tenantId}` },
      (p: { new: unknown }) => setItems((x) => [p.new as N, ...x])).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [sb, tenantId, userId]);
  async function readAll() {
    const ids = items.filter((n) => !n.read_at).map((n) => n.id); if (!ids.length) return;
    await sb.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
    setItems((x) => x.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() }))); router.refresh();
  }
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "নোটিফিকেশন" : "Notifications"}</h1><p className="mt-1 text-sm text-slate-500">{items.filter((n) => !n.read_at).length} {bn ? "টি নতুন" : "new"}</p></div>
        <button onClick={readAll} className="btn-ghost !py-2.5"><CheckCheck className="h-4 w-4" />{bn ? "সব পড়া হয়েছে" : "Mark all read"}</button>
      </div>
      {items.length === 0 ? <div className="card p-10 text-center"><Bell className="mx-auto h-10 w-10 text-slate-400" /><p className="mt-4 font-bold">{bn ? "কোনো নোটিফিকেশন নেই" : "You're all caught up"}</p></div> : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <a href={n.link ? `${base}${n.link}` : "#"} className={`card card-hover flex items-start gap-4 p-4 ${n.read_at ? "opacity-70" : ""}`}>
                <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${n.read_at ? "bg-[var(--tint-2)]" : "glow-dot bg-brand"}`} />
                <span className="min-w-0 flex-1"><span className="block font-semibold">{n.title}</span>{n.body && <span className="block truncate text-sm text-slate-500">{n.body}</span>}</span>
                <span className="shrink-0 text-xs text-slate-500">{new Date(n.created_at).toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
