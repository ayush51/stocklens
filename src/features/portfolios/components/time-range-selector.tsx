import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { TIME_RANGES, type TimeRangeKey } from "@/features/portfolios/lib/time-range";

function hrefFor(basePath: string, range: TimeRangeKey, portfolioId?: string | null): string {
  const params = new URLSearchParams();
  if (portfolioId) params.set("portfolio", portfolioId);
  if (range !== "all") params.set("range", range);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/**
 * Period picker for realized P&L. Plain links (the period lives in the URL),
 * so it works without client JS and a chosen period survives a refresh or a
 * shared link.
 */
export function TimeRangeSelector({
  current,
  basePath,
  portfolioId,
}: {
  current: TimeRangeKey;
  basePath: string;
  /** Kept in the link so changing the period doesn't switch portfolios. */
  portfolioId?: string | null;
}) {
  return (
    <nav aria-label="Realized P&L period" className="flex flex-wrap items-center gap-1.5">
      {TIME_RANGES.map((range) => (
        <Link
          key={range.key}
          href={hrefFor(basePath, range.key, portfolioId)}
          aria-current={range.key === current ? "page" : undefined}
          className={buttonVariants({ variant: range.key === current ? "default" : "outline", size: "sm" })}
        >
          {range.label}
        </Link>
      ))}
    </nav>
  );
}
