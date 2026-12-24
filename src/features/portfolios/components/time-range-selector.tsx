import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { TIME_RANGES, type TimeRangeKey } from "@/features/portfolios/lib/time-range";

/**
 * Period picker for realized P&L. Plain links (the period lives in the URL),
 * so it works without client JS and a chosen period survives a refresh or a
 * shared link.
 */
export function TimeRangeSelector({ current, basePath }: { current: TimeRangeKey; basePath: string }) {
  return (
    <nav aria-label="Realized P&L period" className="flex flex-wrap items-center gap-1.5">
      {TIME_RANGES.map((range) => (
        <Link
          key={range.key}
          href={range.key === "all" ? basePath : `${basePath}?range=${range.key}`}
          aria-current={range.key === current ? "page" : undefined}
          className={buttonVariants({ variant: range.key === current ? "default" : "outline", size: "sm" })}
        >
          {range.label}
        </Link>
      ))}
    </nav>
  );
}
