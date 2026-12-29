import { ChevronDown } from "lucide-react";

export function Faq({ items }: { items: string[][] }) {
  return (
    <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-[var(--tint)]">
      {items.map(([q, a], i) => (
        <details key={q} className="group px-6 py-5" open={i === 0}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
            {q}<ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
          </summary>
          <p className="mt-3 leading-relaxed text-slate-600">{a}</p>
        </details>
      ))}
    </div>
  );
}
