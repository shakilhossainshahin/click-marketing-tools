import { Sparkles } from "lucide-react";

export function Logo({ name = "Click Marketing Tools", light = false }: { name?: string; light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-md"
        style={{ backgroundImage: "linear-gradient(135deg, var(--brand), var(--brand-2))" }}>
        <Sparkles className="h-5 w-5" />
      </span>
      <span className={`text-[15px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>{name}</span>
    </span>
  );
}
