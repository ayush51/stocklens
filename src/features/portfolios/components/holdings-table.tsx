"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GainPill } from "@/features/portfolios/components/gain-pill";
import { sectorColor, sectorFor } from "@/features/portfolios/lib/sectors";
import type { HoldingSummary } from "@/features/portfolios/server/aggregate";
import { formatMoney, formatPercent, formatPlainPercent } from "@/features/portfolios/lib/format";

type SortKey =
  | "ticker"
  | "price"
  | "dailyGainLossPct"
  | "quantity"
  | "averageCost"
  | "marketValue"
  | "unrealizedGainLossPct"
  | "allocationPct";

type TagFilter = "stale" | "unavailable" | "concentrated";

const COLUMNS: { key: SortKey; label: string; align: "left" | "right" }[] = [
  { key: "ticker", label: "Ticker", align: "left" },
  { key: "averageCost", label: "Avg cost", align: "right" },
  { key: "price", label: "Price", align: "right" },
  { key: "dailyGainLossPct", label: "Day", align: "right" },
  { key: "quantity", label: "Quantity", align: "right" },
  { key: "marketValue", label: "Market value", align: "right" },
  { key: "unrealizedGainLossPct", label: "Unrealized G/L", align: "right" },
  { key: "allocationPct", label: "Allocation", align: "right" },
];

function numeric(value: string | null): number {
  if (value === null) return Number.NEGATIVE_INFINITY;
  const n = Number(value);
  return Number.isFinite(n) ? n : Number.NEGATIVE_INFINITY;
}

function tagsFor(row: HoldingSummary): TagFilter[] {
  const tags: TagFilter[] = [];
  if (row.quoteUnavailable) tags.push("unavailable");
  else if (row.isStale) tags.push("stale");
  if (row.isOverConcentrationThreshold) tags.push("concentrated");
  return tags;
}

export function HoldingsTable({
  rows,
  groupBySector = false,
}: {
  rows: HoldingSummary[];
  /** Group rows into collapsible sector sections — for long stock lists. */
  groupBySector?: boolean;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("allocationPct");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [query, setQuery] = useState("");
  const [activeFilters, setActiveFilters] = useState<Set<TagFilter>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const availableFilters = useMemo(() => {
    const present = new Set<TagFilter>();
    for (const row of rows) {
      for (const tag of tagsFor(row)) present.add(tag);
    }
    return present;
  }, [rows]);

  function toggleFilter(tag: TagFilter) {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  }

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const searched = q ? rows.filter((row) => row.ticker.toLowerCase().includes(q)) : rows;
    const filtered =
      activeFilters.size === 0
        ? searched
        : searched.filter((row) => tagsFor(row).some((tag) => activeFilters.has(tag)));

    const sorted = [...filtered].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "ticker") return a.ticker.localeCompare(b.ticker) * dir;
      return (numeric(a[sortKey]) - numeric(b[sortKey])) * dir;
    });
    return sorted;
  }, [rows, query, activeFilters, sortKey, sortDir]);

  const forceOpen = query.trim() !== "" || activeFilters.size > 0;

  const sectorGroups = useMemo(() => {
    const bySector = new Map<string, HoldingSummary[]>();
    for (const row of visibleRows) {
      const sector = sectorFor(row.ticker, row.assetType);
      bySector.set(sector, [...(bySector.get(sector) ?? []), row]);
    }
    return [...bySector.entries()]
      .map(([sector, groupRows]) => ({
        sector,
        rows: groupRows,
        value: groupRows.reduce((sum, r) => sum + Number(r.marketValue ?? r.costBasis), 0),
        unrealized: groupRows.reduce((sum, r) => sum + Number(r.unrealizedGainLoss ?? 0), 0),
      }))
      .sort((a, b) => b.value - a.value);
  }, [visibleRows]);

  const totalValue = sectorGroups.reduce((sum, g) => sum + g.value, 0);

  function toggleSector(sector: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(sector)) next.delete(sector);
      else next.add(sector);
      return next;
    });
  }

  const renderRow = (row: HoldingSummary) => (
    <TableRow key={row.companyId} className="hover:bg-muted/60">
      <TableCell className="font-medium">
        <div className="flex items-center gap-1.5">
          <Link href={`/companies/${row.ticker}`} className="hover:underline">
            {row.ticker}
          </Link>
          {row.quoteUnavailable ? (
            <Badge variant="outline" title="No live quote — showing cost basis instead">
              unavailable
            </Badge>
          ) : row.isStale ? (
            <Badge variant="outline" title="Quote is more than 15 minutes old">
              stale
            </Badge>
          ) : null}
          {row.isOverConcentrationThreshold ? (
            <Badge variant="destructive" title="Above the concentration warning threshold">
              concentrated
            </Badge>
          ) : null}
        </div>
        <p className="text-muted-foreground max-w-[14rem] truncate text-xs font-normal">{row.name}</p>
      </TableCell>
      <TableCell className="text-right font-medium tabular-nums">{formatMoney(row.averageCost)}</TableCell>
      <TableCell className="text-right tabular-nums">
        {row.price === null ? "—" : formatMoney(row.price)}
      </TableCell>
      <TableCell className="text-right">
        <GainPill value={row.dailyGainLossPct}>
          {row.dailyGainLossPct === null ? "—" : formatPercent(row.dailyGainLossPct)}
        </GainPill>
      </TableCell>
      <TableCell className="text-right tabular-nums">{row.quantity}</TableCell>
      <TableCell className="text-right tabular-nums">
        {row.quoteUnavailable ? (
          <span className="text-muted-foreground">{formatMoney(row.costBasis)} (cost basis)</span>
        ) : (
          formatMoney(row.marketValue)
        )}
      </TableCell>
      <TableCell className="text-right">
        <GainPill value={row.unrealizedGainLoss}>
          {row.unrealizedGainLoss === null
            ? "—"
            : `${formatMoney(row.unrealizedGainLoss)} (${formatPercent(row.unrealizedGainLossPct)})`}
        </GainPill>
      </TableCell>
      <TableCell className="text-right tabular-nums">
        <div className="flex items-center justify-end gap-2">
          <div className="bg-muted h-1.5 w-16 overflow-hidden rounded-full">
            <div
              className="bg-chart-1 h-full rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, Number(row.allocationPct) * 4))}%` }}
            />
          </div>
          {formatPlainPercent(row.allocationPct)}
        </div>
      </TableCell>
    </TableRow>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search ticker…"
          aria-label="Search holdings by ticker"
          className="h-8 w-44"
        />
        <span className="text-muted-foreground text-xs">
          {visibleRows.length} of {rows.length}
        </span>
        {groupBySector ? (
          <span className="ml-auto flex gap-2 text-xs">
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              onClick={() => setExpanded(new Set(sectorGroups.map((g) => g.sector)))}
            >
              Expand all
            </button>
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              onClick={() => setExpanded(new Set())}
            >
              Collapse all
            </button>
          </span>
        ) : null}
      </div>
      {availableFilters.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-xs">Filter:</span>
          {(["unavailable", "stale", "concentrated"] as const)
            .filter((tag) => availableFilters.has(tag))
            .map((tag) => (
              <button key={tag} type="button" onClick={() => toggleFilter(tag)}>
                <Badge
                  variant={activeFilters.has(tag) ? "default" : "outline"}
                  className="cursor-pointer select-none"
                >
                  {tag}
                </Badge>
              </button>
            ))}
        </div>
      ) : null}
      {groupBySector ? (
        <div className="space-y-3">
          {sectorGroups.map((group) => {
            const isOpen = forceOpen || expanded.has(group.sector);
            const pct = totalValue > 0 ? (group.value / totalValue) * 100 : 0;
            return (
              <div key={group.sector} className="bg-card overflow-hidden rounded-xl border">
                <button
                  type="button"
                  onClick={() => toggleSector(group.sector)}
                  aria-expanded={isOpen}
                  className="hover:bg-muted/40 flex w-full items-center gap-3 px-4 py-3 text-left"
                >
                  <ChevronRight
                    className={`text-muted-foreground size-4 shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`}
                  />
                  <span
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: sectorColor(group.sector) }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{group.sector}</p>
                    <p className="text-muted-foreground text-xs">
                      {group.rows.length} {group.rows.length === 1 ? "stock" : "stocks"} · {pct.toFixed(1)}%
                      of these holdings
                    </p>
                  </div>
                  <div className="hidden w-24 sm:block" aria-hidden="true">
                    <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, pct * 2)}%`,
                          backgroundColor: sectorColor(group.sector),
                        }}
                      />
                    </div>
                  </div>
                  <span className="text-muted-foreground hidden w-24 text-right text-sm tabular-nums md:block">
                    {formatMoney(String(group.value))}
                  </span>
                  <GainPill value={String(group.unrealized)}>
                    {formatMoney(String(group.unrealized))}
                  </GainPill>
                </button>
                {isOpen ? (
                  <div className="bg-muted/20 border-t">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {COLUMNS.map((col) => (
                            <TableHead
                              key={col.key}
                              className={col.align === "right" ? "text-right" : undefined}
                            >
                              <button
                                type="button"
                                onClick={() => toggleSort(col.key)}
                                className={`hover:text-foreground inline-flex items-center gap-1 ${col.align === "right" ? "flex-row-reverse" : ""}`}
                              >
                                {col.label}
                                {sortKey === col.key ? (
                                  sortDir === "asc" ? (
                                    <ArrowUp className="size-3" />
                                  ) : (
                                    <ArrowDown className="size-3" />
                                  )
                                ) : (
                                  <ArrowUpDown className="text-muted-foreground/50 size-3" />
                                )}
                              </button>
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>{group.rows.map(renderRow)}</TableBody>
                    </Table>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {COLUMNS.map((col) => (
                <TableHead key={col.key} className={col.align === "right" ? "text-right" : undefined}>
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className={`hover:text-foreground inline-flex items-center gap-1 ${col.align === "right" ? "flex-row-reverse" : ""}`}
                  >
                    {col.label}
                    {sortKey === col.key ? (
                      sortDir === "asc" ? (
                        <ArrowUp className="size-3" />
                      ) : (
                        <ArrowDown className="size-3" />
                      )
                    ) : (
                      <ArrowUpDown className="text-muted-foreground/50 size-3" />
                    )}
                  </button>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>{visibleRows.map(renderRow)}</TableBody>
        </Table>
      )}
    </div>
  );
}
