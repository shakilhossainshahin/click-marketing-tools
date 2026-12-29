/** Infinite horizontal ticker (pure CSS). */
export function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <div className="flex w-max animate-marquee gap-10 py-1 hover:[animation-play-state:paused]">
        {row.map((c, i) => (
          <span key={i} className="flex items-center gap-3 whitespace-nowrap text-sm text-slate-500">
            <span className="glow-dot h-1.5 w-1.5 rounded-full bg-brand" />{c}
          </span>
        ))}
      </div>
    </div>
  );
}
