"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** Read-only value with a copy button (webhook URLs, embed snippets). */
export function CopyField({ value, multiline = false, label }: { value: string; multiline?: boolean; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1600); } catch { /* ignore */ } };
  return (
    <div className="mt-2">
      {label && <p className="mb-1 text-xs font-semibold text-slate-500">{label}</p>}
      <div className="flex items-start gap-2">
        {multiline
          ? <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-[var(--line)] bg-[var(--code)] p-3 font-mono text-[11px] leading-relaxed">{value}</pre>
          : <code className="min-w-0 flex-1 truncate rounded-xl border border-[var(--line)] bg-[var(--code)] px-3 py-2 font-mono text-xs">{value}</code>}
        <button type="button" onClick={copy} className="btn btn-ghost shrink-0 !px-3 !py-2 text-xs" aria-label="Copy">
          {done ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}{done ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
