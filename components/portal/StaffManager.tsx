"use client";
import { Check, Copy, Loader2, Mail, Trash2, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Member = { id: string; user_id: string; role: string; status: string; profiles: { full_name: string | null; phone: string | null } | null };
type Invite = { id: string; email: string | null; role: string; token: string; accepted_at: string | null; expires_at: string };
const ROLES = [["tenant_admin", "অ্যাডমিন", "Admin"], ["staff", "স্টাফ", "Staff"], ["sub_agent", "সাব-এজেন্ট", "Sub-agent"]];

/** Team members + invitation links. Invitees open the link, sign in or sign up, and join with the chosen role. */
export function StaffManager({ tenantId, base, bn, canManage }: { tenantId: string; base: string; bn: boolean; canManage: boolean }) {
  const sb = supabaseBrowser();
  const [members, setMembers] = useState<Member[]>([]); const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState(""); const [role, setRole] = useState("staff"); const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(""); const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const [m, i] = await Promise.all([
      sb.from("memberships").select("id,user_id,role,status").eq("tenant_id", tenantId).neq("role", "customer").order("created_at"),
      sb.from("invitations").select("id,email,role,token,accepted_at,expires_at").eq("tenant_id", tenantId).is("accepted_at", null).order("created_at", { ascending: false }),
    ]);
    const ms = (m.data ?? []) as Omit<Member, "profiles">[];
    const { data: profs } = ms.length ? await sb.from("profiles").select("user_id,full_name,phone").in("user_id", ms.map((x) => x.user_id)) : { data: [] };
    setMembers(ms.map((x) => ({ ...x, profiles: (profs ?? []).find((p: { user_id: string }) => p.user_id === x.user_id) ?? null })));
    setInvites((i.data ?? []) as Invite[]);
  }, [sb, tenantId]);
  useEffect(() => { load(); }, [load]);
  const link = (t: string) => `${typeof window !== "undefined" ? window.location.origin : ""}${base}/invite/${t}`;
  async function invite(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { data, error } = await sb.from("invitations").insert({ tenant_id: tenantId, email: email.trim().toLowerCase(), role }).select("token").single();
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setEmail(""); await navigator.clipboard?.writeText(link(data.token)).catch(() => null); setCopied(data.token); load();
  }
  const label = (r: string) => { const x = ROLES.find((y) => y[0] === r); return x ? (bn ? x[1] : x[2]) : r === "tenant_owner" ? (bn ? "মালিক" : "Owner") : r; };
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{bn ? "স্টাফ ও টিম" : "Staff & team"}</h1><p className="mt-1 text-sm text-slate-500">{bn ? "টিমে কে আছে, কার কী রোল" : "Who's on the team and their role"}</p></div>
      {canManage && (
        <form onSubmit={invite} className="card grid gap-3 p-5 sm:grid-cols-[1fr_auto_auto]">
          <label className="field-input flex items-center gap-2 !py-2.5"><Mail className="h-4 w-4 text-slate-400" />
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={bn ? "স্টাফের ইমেইল" : "Team member's email"} className="min-w-0 flex-1 bg-transparent outline-none" /></label>
          <select value={role} onChange={(e) => setRole(e.target.value)} className="field-input !w-auto !py-2.5">{ROLES.map((r) => <option key={r[0]} value={r[0]} className="bg-[var(--option)]">{bn ? r[1] : r[2]}</option>)}</select>
          <button disabled={busy} className="btn-primary !py-2.5">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}{bn ? "ইনভাইট লিংক" : "Create invite link"}</button>
          {err && <p className="text-sm text-red-300 sm:col-span-3">{err}</p>}
        </form>
      )}
      {invites.length > 0 && (
        <section className="card p-5">
          <h2 className="font-bold">{bn ? "অপেক্ষমাণ ইনভাইট" : "Pending invites"}</h2>
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0"><span className="block truncate font-medium">{i.email}</span><span className="text-xs text-slate-500">{label(i.role)}</span></span>
                <span className="flex gap-2">
                  <button onClick={async () => { await navigator.clipboard?.writeText(link(i.token)).catch(() => null); setCopied(i.token); }} className="btn-ghost !px-3 !py-2 text-xs">{copied === i.token ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}{bn ? "লিংক কপি" : "Copy link"}</button>
                  {canManage && <button onClick={async () => { await sb.from("invitations").delete().eq("id", i.id); load(); }} className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card p-5">
        <h2 className="font-bold">{bn ? "টিম সদস্য" : "Team members"} · {members.length}</h2>
        <ul className="mt-3 divide-y divide-[var(--line-soft)]">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand">{(m.profiles?.full_name ?? "?").slice(0, 1)}</span>
                <span className="min-w-0"><span className="block truncate font-semibold">{m.profiles?.full_name ?? "—"}</span><span className="text-xs text-slate-500">{m.profiles?.phone ?? ""}</span></span>
              </span>
              <span className="rounded-full bg-[var(--tint)] px-3 py-1 text-xs font-semibold">{label(m.role)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
