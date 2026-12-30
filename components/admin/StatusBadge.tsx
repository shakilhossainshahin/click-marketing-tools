const OK = ["active", "verified", "resolved", "paid", "closed"];
const WARN = ["trial", "trialing", "pending", "open", "pending_review", "pending_payment", "initiated", "grace", "new"];
const BAD = ["suspended", "cancelled", "failed", "rejected", "past_due", "read_only", "refunded", "urgent"];

/** Coloured pill for any status value from the platform tables. */
export function StatusBadge({ s }: { s: string | null | undefined }) {
  const v = (s ?? "").toLowerCase();
  const cls = OK.includes(v) ? "badge-ok" : WARN.includes(v) ? "badge-warn" : BAD.includes(v) ? "badge-bad" : "badge-muted";
  return <span className={`badge ${cls} capitalize`}>{v ? v.replace(/_/g, " ") : "—"}</span>;
}
