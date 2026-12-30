import { Mail, Phone } from "lucide-react";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { fmtDate, getAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enquiries · Super admin" };
type Ld = { id: string; name: string; agency: string | null; phone: string | null; email: string | null; message: string | null; preferred_time: string | null; created_at: string };

/** Contact-form enquiries from the public Click Marketing Tools website. */
export default async function Enquiries() {
  const a = await getAdmin();
  if (!a.isAdmin) return <AdminGate email={a.email} />;
  const { data } = await a.sb.from("leads").select("id,name,agency,phone,email,message,preferred_time,created_at").order("created_at", { ascending: false }).limit(150);
  const leads = (data ?? []) as Ld[];
  return (
    <AdminShell active="enquiries" email={a.email} title="Website enquiries" sub={`${leads.length} enquiries from the public website contact form`}>
      <div className="stagger grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {leads.map((l) => (
          <article key={l.id} className="card card-hover p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><b className="block truncate">{l.name}</b>{l.agency && <span className="text-sm text-slate-500">{l.agency}</span>}</div>
              <span className="badge badge-muted shrink-0">{fmtDate(l.created_at)}</span>
            </div>
            {l.message && <p className="mt-3 line-clamp-4 text-sm text-slate-600">{l.message}</p>}
            {l.preferred_time && <p className="mt-2 text-xs text-slate-500">Best time: {l.preferred_time}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {l.phone && <a href={`tel:${l.phone}`} className="btn-ghost !px-3 !py-1.5 text-xs"><Phone className="h-3.5 w-3.5" />{l.phone}</a>}
              {l.email && <a href={`mailto:${l.email}`} className="btn-ghost !px-3 !py-1.5 text-xs"><Mail className="h-3.5 w-3.5" />Email</a>}
            </div>
          </article>
        ))}
        {!leads.length && <div className="card p-10 text-center text-sm text-slate-500 md:col-span-2 xl:col-span-3">No enquiries yet.</div>}
      </div>
    </AdminShell>
  );
}
