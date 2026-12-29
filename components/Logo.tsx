/** Brand mark: the uploaded logo with a soft neon glow + wordmark. */
export function Logo({ name = "Click Marketing Tools", light = false, size = 36 }: { name?: string; light?: boolean; size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-96.png" alt="" width={size} height={size} className="rounded-xl shadow-[0_0_22px_-4px_var(--brand)]" style={{ width: size, height: size }} />
      <span className={`text-[15px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>{name}</span>
    </span>
  );
}
