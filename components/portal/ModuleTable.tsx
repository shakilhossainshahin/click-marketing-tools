"use client";
import { ArrowRightLeft, Loader2, Paperclip, Pencil, Play, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MODULES, type Field } from "@/lib/modules";
import { formatMoney } from "@/lib/money";
import { supabaseBrowser } from "@/lib/supabase/client";

type Row = Record<string, unknown> & { id: string };
const today = () => new Date().toISOString().slice(0, 10);

/** One component for every module: data, relations and permissions all come from Supabase (RLS). */
export function ModuleTable({ moduleKey, tenantId, locale }: { moduleKey: string; tenantId: string; locale: string }) {
  const m = MODULES[moduleKey];
  const bn = locale === "bn";
  const L = (x: [string, string]) => (bn ? x[0] : x[1]);
  const sb = supabaseBrowser();
  const [rows, setRows] = useState<Row[]>([]);
  const [refs, setRefs] = useState<Record<string, { id: string; label: string }[]>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await sb.from(m.table).select(m.select).eq("tenant_id", tenantId).order(m.order, { ascending: false }).limit(300);
    if (error) setErr(error.message); else setRows((data ?? []) as unknown as Row[]);
    setLoading(false);
  }, [sb, m, tenantId]);

  useEffect(() => {
    load();
    const refFields = m.fields.filter((f) => f.type === "ref" && f.ref);
    Promise.all(refFields.map(async (f) => {
      const { data } = await sb.from(f.ref!.table).select(`id, ${f.ref!.label}`).eq("tenant_id", tenantId).limit(500);
      return [f.key, ((data ?? []) as unknown as Record<string, string>[]).map((r) => ({ id: r.id, label: String(r[f.ref!.label] ?? "") }))] as const;
    })).then((pairs) => setRefs(Object.fromEntries(pairs)));
    // live updates: any change to this table in this agency refreshes the list
    const ch = sb.channel(`m-${m.table}-${tenantId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: m.table, filter: `tenant_id=eq.${tenantId}` }, () => load())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [load, m, sb, tenantId]);

  const fmt = (f: Field, r: Row): string => {
    const v = r[f.key];
    if (v == null || v === "") return "—";
    if (f.type === "money") return formatMoney(Number(v), "BDT", locale);
    if (f.type === "select") { const o = f.options?.find((x) => x.value === v); return o ? L(o.label) : String(v); }
    if (f.type === "ref") return refs[f.key]?.find((x) => x.id === v)?.label ?? "…";
    if (f.key === "created_at") return new Date(String(v)).toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
    if (f.type === "date" || f.type === "datetime") return new Date(String(v)).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
    if (f.type === "file") return bn ? "ফাইল আছে" : "Attached";
    return String(v);
  };
  const listFields = m.fields.filter((f) => f.list);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => listFields.some((f) => fmt(f, r).toLowerCase().includes(s)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, refs]);

  async function inline(r: Row, f: Field, value: string) {
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, [f.key]: value } : x)));
    const { error } = await sb.from(m.table).update({ [f.key]: value }).eq("id", r.id);
    if (error) { setErr(error.message); load(); }
  }
  async function remove(r: Row) {
    if (!confirm(bn ? "মুছে ফেলবেন?" : "Delete this?")) return;
    const { error } = await sb.from(m.table).delete().eq("id", r.id);
    if (error) setErr(error.message); else load();
  }
  async function convert(r: Row) {
    const { error } = await sb.rpc("convert_lead", { p_lead: r.id });
    if (error) setErr(error.message); else load();
  }
  async function startCampaign(r: Row) {
    const { data, error } = await sb.rpc("queue_campaign", { p_campaign: r.id });
    if (error) setErr(error.message); else { setErr(""); alert(bn ? `${data}টি কল সারিতে যোগ হয়েছে` : `${data} calls queued`); load(); }
  }
  async function openFile(path: string) {
    const { data } = await sb.storage.from("tenant-documents").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }
  const badge = (f: Field, r: Row) => {
    const v = String(r[f.key] ?? "");
    const hot = ["new", "requested", "pending", "todo", "hold", "enquiry"].includes(v);
    const ok = ["converted", "verified", "paid", "done", "issued", "completed", "departed", "visa"].includes(v);
    const bad = ["lost", "rejected", "cancelled", "refunded"].includes(v);
    return ok ? "bg-emerald-400/15 text-emerald-300" : bad ? "bg-red-500/10 text-red-300" : hot ? "bg-brand-soft text-brand" : "bg-[var(--tint)] text-slate-700";
  };
  const cell = (f: Field, r: Row) => {
    if (f.inline && f.type === "select" && !m.readOnly) {
      return (
        <select value={String(r[f.key] ?? "")} onChange={(e) => inline(r, f, e.target.value)} onClick={(e) => e.stopPropagation()}
          className={`cursor-pointer rounded-full border-0 px-3 py-1 text-xs font-semibold outline-none ${badge(f, r)}`}>
          {f.options?.map((o) => <option key={o.value} value={o.value} className="bg-[var(--option)] text-white">{L(o.label)}</option>)}
        </select>
      );
    }
    if (f.type === "file" && r[f.key]) return <button onClick={(e) => { e.stopPropagation(); openFile(String(r[f.key])); }} className="inline-flex items-center gap-1 text-brand"><Paperclip className="h-3.5 w-3.5" />{bn ? "দেখুন" : "View"}</button>;
    return <span className={f.type === "money" ? "font-semibold tabular-nums" : ""}>{fmt(f, r)}</span>;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{L(m.title)}</h1>
          <p className="mt-1 text-sm text-slate-500">{L(m.subtitle)} · {rows.length}</p>
        </div>
        <div className="flex gap-2">
          <label className="field-input flex !w-auto flex-1 items-center gap-2 !py-2.5 sm:w-64">
            <Search className="h-4 w-4 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={bn ? "খুঁজুন…" : "Search…"} className="min-w-0 flex-1 bg-transparent outline-none" />
          </label>
          {!m.readOnly && <button onClick={() => setEdit("new")} className="btn-primary shrink-0 !py-2.5"><Plus className="h-4 w-4" /><span className="hidden sm:inline">{bn ? "নতুন" : "Add"}</span></button>}
        </div>
      </div>
      {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{err} <button className="ml-2 underline" onClick={() => setErr("")}>OK</button></p>}

      {loading ? (
        <div className="card flex items-center justify-center p-12"><Loader2 className="h-6 w-6 animate-spin text-brand" /></div>
      ) : shown.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-lg font-bold">{L(m.empty)}</p>
          {!m.readOnly && <button onClick={() => setEdit("new")} className="btn-primary mt-5"><Plus className="h-4 w-4" />{bn ? "প্রথমটি যোগ করুন" : "Add the first one"}</button>}
        </div>
      ) : (
        <>
          {/* phones: cards */}
          <div className="space-y-3 md:hidden">
            {shown.map((r) => (
              <div key={r.id} className="card p-4" onClick={() => !m.readOnly && setEdit(r)}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{cell(listFields[0], r)}</p>
                  {listFields.filter((f) => f.inline).map((f) => <span key={f.key}>{cell(f, r)}</span>)}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  {listFields.slice(1).filter((f) => !f.inline).map((f) => (
                    <div key={f.key} className="min-w-0"><dt className="text-xs text-slate-500">{L(f.label)}</dt><dd className="truncate">{cell(f, r)}</dd></div>
                  ))}
                </dl>
                {m.actions?.includes("start_campaign") && (
                  <button onClick={(e) => { e.stopPropagation(); startCampaign(r); }} className="btn-ghost mt-3 w-full !py-2 text-xs"><Play className="h-3.5 w-3.5" />{bn ? "ক্যাম্পেইন শুরু" : "Start campaign"}</button>
                )}
                {m.actions?.includes("convert_lead") && r.status !== "converted" && (
                  <button onClick={(e) => { e.stopPropagation(); convert(r); }} className="btn-ghost mt-3 w-full !py-2 text-xs"><ArrowRightLeft className="h-3.5 w-3.5" />{bn ? "ক্লায়েন্ট বানান" : "Convert to client"}</button>
                )}
              </div>
            ))}
          </div>
          {/* desktop: table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--line)] text-xs uppercase tracking-wide text-slate-500">
                <tr>{listFields.map((f) => <th key={f.key} className="px-4 py-3.5 font-medium">{L(f.label)}</th>)}<th className="w-px" /></tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-soft)]">
                {shown.map((r) => (
                  <tr key={r.id} className="group transition hover:bg-[var(--tint)]">
                    {listFields.map((f, i) => <td key={f.key} className={`px-4 py-3 ${i === 0 ? "font-semibold" : ""}`}>{cell(f, r)}</td>)}
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <div className="flex justify-end gap-1 opacity-70 transition group-hover:opacity-100">
                        {m.actions?.includes("convert_lead") && r.status !== "converted" && (
                          <button title={bn ? "ক্লায়েন্ট বানান" : "Convert to client"} onClick={() => convert(r)} className="rounded-lg p-2 text-brand hover:bg-[var(--tint-2)]"><ArrowRightLeft className="h-4 w-4" /></button>
                        )}
                        {m.actions?.includes("start_campaign") && (
                          <button title={bn ? "ক্যাম্পেইন শুরু" : "Start campaign"} onClick={() => startCampaign(r)} className="rounded-lg p-2 text-brand hover:bg-[var(--tint-2)]"><Play className="h-4 w-4" /></button>
                        )}
                        {!m.readOnly && <button title={bn ? "এডিট" : "Edit"} onClick={() => setEdit(r)} className="rounded-lg p-2 text-slate-500 hover:bg-[var(--tint-2)] hover:text-ink"><Pencil className="h-4 w-4" /></button>}
                        {!m.readOnly && !m.noDelete && <button title={bn ? "মুছুন" : "Delete"} onClick={() => remove(r)} className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {edit && <EditDrawer moduleKey={moduleKey} tenantId={tenantId} bn={bn} row={edit === "new" ? null : edit} refs={refs} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function EditDrawer({ moduleKey, tenantId, bn, row, refs, onClose, onSaved }: {
  moduleKey: string; tenantId: string; bn: boolean; row: Row | null; refs: Record<string, { id: string; label: string }[]>; onClose: () => void; onSaved: () => void;
}) {
  const m = MODULES[moduleKey];
  const L = (x: [string, string]) => (bn ? x[0] : x[1]);
  const sb = supabaseBrowser();
  const fields = m.fields.filter((f) => f.form !== false);
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => {
    const raw = row?.[f.key];
    if (f.type === "money") return [f.key, raw != null ? String(Number(raw) / 100) : ""];
    if ((f.type === "date" || f.type === "datetime") && raw) return [f.key, String(raw).slice(0, 10)];
    if (!row && f.type === "date" && ["paid_at", "entry_date"].includes(f.key)) return [f.key, today()];
    if (!row && f.type === "select" && f.options) return [f.key, f.required || f.inline || ["method", "commission_type", "priority"].includes(f.key) ? f.options[0].value : ""];
    return [f.key, raw == null ? "" : String(raw)];
  })));
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const payload: Record<string, unknown> = {};
    for (const f of fields) {
      const x = v[f.key];
      if (f.type === "file") continue;
      if (x === "" || x == null) { if (row) payload[f.key] = null; continue; } // on create, let DB defaults apply
      payload[f.key] = f.type === "money" ? Math.round(parseFloat(x) * 100) : f.type === "number" ? Number(x) : x;
    }
    if (file) {
      const path = `${tenantId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
      const up = await sb.storage.from("tenant-documents").upload(path, file, { upsert: false });
      if (up.error) { setErr(up.error.message); setBusy(false); return; }
      payload.file_path = path;
      if (moduleKey === "documents" && (!payload.status || payload.status === "requested")) payload.status = "uploaded";
    }
    const res = row
      ? await sb.from(m.table).update(payload).eq("id", row.id)
      : await sb.from(m.table).insert({ ...payload, tenant_id: tenantId });
    setBusy(false);
    if (res.error) { setErr(res.error.message); return; }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <form onSubmit={save} className="glass relative flex h-full w-full max-w-lg animate-fade-up flex-col !rounded-none !rounded-l-3xl !bg-[var(--panel)] sm:my-3 sm:mr-3 sm:h-auto sm:max-h-[calc(100dvh-1.5rem)] sm:!rounded-3xl">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-4">
          <h2 className="text-lg font-bold">{row ? (bn ? "এডিট" : "Edit") : (bn ? "নতুন" : "New")} · {L(m.title)}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-[var(--tint-2)]"><X className="h-5 w-5" /></button>
        </div>
        <div className="grid flex-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {fields.map((f) => (
            <label key={f.key} className={`block ${f.wide || f.type === "textarea" || f.type === "file" ? "sm:col-span-2" : ""}`}>
              <span className="text-sm font-semibold text-slate-700">{L(f.label)}{f.required && <span className="text-brand"> *</span>}</span>
              <div className="mt-1.5">
                {f.type === "select" ? (
                  <select required={f.required} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} className="field-input">
                    {!f.required && <option value="" className="bg-[var(--option)]">—</option>}
                    {f.options?.map((o) => <option key={o.value} value={o.value} className="bg-[var(--option)]">{L(o.label)}</option>)}
                  </select>
                ) : f.type === "ref" ? (
                  <select required={f.required} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} className="field-input">
                    <option value="" className="bg-[var(--option)]">—</option>
                    {(refs[f.key] ?? []).map((o) => <option key={o.id} value={o.id} className="bg-[var(--option)]">{o.label}</option>)}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea rows={3} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} className="field-input" />
                ) : f.type === "file" ? (
                  <input type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="field-input file:mr-3 file:rounded-xl file:border-0 file:bg-brand file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-[var(--on-brand)]" />
                ) : (
                  <input required={f.required} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} className="field-input"
                    type={f.type === "money" || f.type === "number" ? "number" : f.type === "date" || f.type === "datetime" ? "date" : f.type === "tel" ? "tel" : f.type === "email" ? "email" : "text"}
                    step={f.type === "money" ? "0.01" : undefined} min={f.type === "money" ? "0" : undefined} inputMode={f.type === "money" ? "decimal" : undefined}
                    placeholder={f.type === "money" ? "৳" : undefined} />
                )}
              </div>
            </label>
          ))}
          {err && <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-300 sm:col-span-2">{err}</p>}
        </div>
        <div className="flex gap-3 border-t border-[var(--line)] px-6 py-4">
          <button type="button" onClick={onClose} className="btn-ghost flex-1">{bn ? "বাতিল" : "Cancel"}</button>
          <button disabled={busy} className="btn-primary flex-1">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : bn ? "সেভ করুন" : "Save"}</button>
        </div>
      </form>
    </div>
  );
}
