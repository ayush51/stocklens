import { gainLossArrow } from "@/features/portfolios/lib/format";

export function gainPillClassName(value: string | null): string {
  if (value === null) return "bg-muted text-muted-foreground";
  const num = Number(value);
  if (num > 0) return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  if (num < 0) return "bg-rose-500/15 text-rose-700 dark:text-rose-300";
  return "bg-muted text-muted-foreground";
}

/** Tinted pill for a gain/loss figure — color plus an arrow, so direction isn't color-only. */
export function GainPill({ value, children }: { value: string | null; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium tabular-nums ${gainPillClassName(value)}`}
    >
      <span aria-hidden="true">{gainLossArrow(value)}</span>
      {children}
    </span>
  );
}
