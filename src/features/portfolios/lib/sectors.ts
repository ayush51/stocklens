import type { ClosedPositionSummary, HoldingSummary } from "@/features/portfolios/server/aggregate";

/**
 * Sector per ticker (GICS-style). Company.sector is empty for almost every
 * holding (SEC EDGAR doesn't supply it), so this is a maintained lookup; an
 * unlisted ticker falls back to Company.sector-less "Other" rather than a
 * guess. Funds are never given a sector — they go in "ETFs".
 */
const SECTOR_BY_TICKER: Record<string, string> = {
  AAPL: "Technology",
  MSFT: "Technology",
  ORCL: "Technology",
  PLTR: "Technology",
  CRWV: "Technology",
  NBIS: "Technology",
  ANT: "Technology",
  SMCI: "Technology",
  APH: "Technology",
  NVDA: "Semiconductors",
  AMD: "Semiconductors",
  AVGO: "Semiconductors",
  INTC: "Semiconductors",
  MRVL: "Semiconductors",
  AMKR: "Semiconductors",
  GOOGL: "Communication Services",
  META: "Communication Services",
  DIS: "Communication Services",
  AMZN: "Consumer Discretionary",
  NKE: "Consumer Discretionary",
  BBWI: "Consumer Discretionary",
  KO: "Consumer Staples",
  PFE: "Health Care",
  SOFI: "Financials",
  HOOD: "Financials",
  BLK: "Financials",
  UBER: "Industrials",
  LMT: "Industrials",
  JOBY: "Industrials",
  VRT: "Industrials",
  CCJ: "Energy",
  VST: "Utilities",
  // Sold positions — kept so their realized P&L lands in the right sector.
  IBM: "Technology",
  CRM: "Technology",
  MU: "Semiconductors",
  RDDT: "Communication Services",
  TSLA: "Consumer Discretionary",
  LCID: "Consumer Discretionary",
  UNH: "Health Care",
  BMNR: "Financials",
  EH: "Industrials",
  EVTL: "Industrials",
};

/** One stable color per sector, shared by the pie chart, legend and table so a sector looks the same everywhere. */
const SECTOR_COLORS: Record<string, string> = {
  Technology: "var(--chart-1)",
  Semiconductors: "var(--chart-4)",
  "Communication Services": "var(--chart-2)",
  ETFs: "var(--chart-3)",
  Financials: "var(--chart-5)",
  "Consumer Discretionary": "oklch(0.68 0.14 200)",
  Industrials: "oklch(0.70 0.17 130)",
  "Health Care": "oklch(0.68 0.2 350)",
  Energy: "oklch(0.72 0.12 60)",
  Utilities: "oklch(0.62 0.12 280)",
  "Consumer Staples": "oklch(0.66 0.1 30)",
};

export function sectorColor(sector: string): string {
  return SECTOR_COLORS[sector] ?? "var(--muted-foreground)";
}

export const ETF_SECTOR = "ETFs";
export const OTHER_SECTOR = "Other";

export function sectorFor(ticker: string, assetType: "STOCK" | "ETF"): string {
  if (assetType === "ETF") return ETF_SECTOR;
  return SECTOR_BY_TICKER[ticker.toUpperCase()] ?? OTHER_SECTOR;
}

export interface SectorGroup {
  sector: string;
  holdings: HoldingSummary[];
  closed: ClosedPositionSummary[];
  /** Market value of held positions (cost basis where a quote is missing). */
  value: number;
  /** Share of all held value. */
  pct: number;
  realized: number;
  unrealized: number;
  total: number;
}

const num = (v: string | null): number => (v === null ? 0 : Number(v));

/**
 * Groups held positions — and fully sold ones, by the sector they belonged
 * to — into sectors, largest first. ETFs are always their own group, last
 * among equal values so the stock sectors lead.
 */
export function groupBySector(
  holdings: HoldingSummary[],
  closedPositions: ClosedPositionSummary[] = [],
): SectorGroup[] {
  const groups = new Map<string, SectorGroup>();
  const group = (sector: string): SectorGroup => {
    let g = groups.get(sector);
    if (!g) {
      g = { sector, holdings: [], closed: [], value: 0, pct: 0, realized: 0, unrealized: 0, total: 0 };
      groups.set(sector, g);
    }
    return g;
  };

  for (const h of holdings) {
    const g = group(sectorFor(h.ticker, h.assetType));
    g.holdings.push(h);
    g.value += num(h.marketValue ?? h.costBasis);
    g.realized += num(h.realizedGainLoss);
    g.unrealized += num(h.unrealizedGainLoss);
    g.total += num(h.totalGainLoss ?? h.realizedGainLoss);
  }
  for (const c of closedPositions) {
    const g = group(sectorFor(c.ticker, c.assetType));
    g.closed.push(c);
    g.realized += num(c.realizedGainLoss);
    g.total += num(c.realizedGainLoss);
  }

  const all = [...groups.values()];
  const totalValue = all.reduce((sum, g) => sum + g.value, 0);
  for (const g of all) g.pct = totalValue > 0 ? (g.value / totalValue) * 100 : 0;

  return all.sort((a, b) => b.value - a.value || a.sector.localeCompare(b.sector));
}

/** Pie-chart slices from sector groups — only sectors that currently hold value. */
export function toSectorSlices(groups: SectorGroup[]): { sector: string; pct: number; value: number }[] {
  return groups.filter((g) => g.value > 0).map((g) => ({ sector: g.sector, pct: g.pct, value: g.value }));
}
