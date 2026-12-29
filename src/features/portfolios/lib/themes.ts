import type { HoldingSummary } from "@/features/portfolios/server/aggregate";

/**
 * Themes cut across sectors: an AI-demand slowdown hits chips, cloud
 * providers, power and networking together, which a sector view can't show.
 * This is a judgment-call grouping, kept in one place so it's easy to edit —
 * not an official classification. A stock can belong to only one theme here.
 */
export const THEMES: Record<string, { label: string; tickers: string[] }> = {
  ai: {
    label: "AI & data-center buildout",
    tickers: [
      "NVDA",
      "AMD",
      "AVGO",
      "MRVL",
      "INTC",
      "SMCI",
      "AMKR",
      "APH",
      "VRT",
      "ORCL",
      "CRWV",
      "NBIS",
      "PLTR",
      "SMH",
      "CIBR",
      "ANT",
      "VST",
      "CCJ",
    ],
  },
  bigTech: {
    label: "Big tech platforms",
    tickers: ["AAPL", "MSFT", "GOOGL", "META", "AMZN", "FTEC", "QQQ"],
  },
};

export interface ThemeExposure {
  key: string;
  label: string;
  value: number;
  pct: number;
  holdings: { ticker: string; value: number }[];
}

/** Share of held value in each theme, plus what's left over under "Everything else". */
export function themeExposure(holdings: HoldingSummary[]): ThemeExposure[] {
  const valueOf = (h: HoldingSummary) => Number(h.marketValue ?? h.costBasis);
  const total = holdings.reduce((sum, h) => sum + valueOf(h), 0);
  if (total <= 0) return [];

  const claimed = new Set<string>();
  const themes: ThemeExposure[] = Object.entries(THEMES).map(([key, theme]) => {
    const members = holdings
      .filter((h) => theme.tickers.includes(h.ticker.toUpperCase()) && !claimed.has(h.ticker))
      .map((h) => ({ ticker: h.ticker, value: valueOf(h) }))
      .sort((a, b) => b.value - a.value);
    members.forEach((m) => claimed.add(m.ticker));
    const value = members.reduce((sum, m) => sum + m.value, 0);
    return { key, label: theme.label, value, pct: (value / total) * 100, holdings: members };
  });

  const rest = holdings
    .filter((h) => !claimed.has(h.ticker))
    .map((h) => ({ ticker: h.ticker, value: valueOf(h) }))
    .sort((a, b) => b.value - a.value);
  const restValue = rest.reduce((sum, m) => sum + m.value, 0);
  return [
    ...themes,
    {
      key: "other",
      label: "Everything else",
      value: restValue,
      pct: (restValue / total) * 100,
      holdings: rest,
    },
  ];
}
