/** Fill {placeholders} in a message string. */
export function fill(msg: string, vars: Record<string, string | number>): string {
  return msg.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
