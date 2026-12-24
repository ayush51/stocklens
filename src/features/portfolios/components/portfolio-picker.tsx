import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/**
 * Which portfolio the dashboard is showing. Portfolios are never combined —
 * each is its own view (e.g. a brokerage account vs. a family member's
 * manual portfolio).
 */
export function PortfolioPicker({
  portfolios,
  selectedId,
  range,
}: {
  portfolios: { id: string; name: string; source: string }[];
  selectedId: string | null;
  range: string;
}) {
  if (portfolios.length < 2) return null;
  return (
    <nav aria-label="Portfolio" className="flex flex-wrap items-center gap-1.5">
      <span className="text-muted-foreground mr-1 text-xs">Portfolio:</span>
      {portfolios.map((p) => {
        const params = new URLSearchParams({ portfolio: p.id });
        if (range !== "all") params.set("range", range);
        return (
          <Link
            key={p.id}
            href={`/dashboard?${params.toString()}`}
            aria-current={p.id === selectedId ? "page" : undefined}
            className={buttonVariants({ variant: p.id === selectedId ? "default" : "outline", size: "sm" })}
          >
            {p.name}
          </Link>
        );
      })}
    </nav>
  );
}
