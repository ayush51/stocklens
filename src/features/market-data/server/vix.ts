import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export interface VixReading {
  value: number;
  /** Change vs the previous close, in index points. */
  change: number;
  changePct: number;
  yearHigh: number | null;
  yearLow: number | null;
  /** Where the number came from; Yahoo is near-live, FRED is the prior close. */
  source: "yahoo" | "fred";
  asOf: Date;
}

const YAHOO_URL = "https://query1.finance.yahoo.com/v8/finance/chart/%5EVIX?range=1y&interval=1d";
const FRED_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS";

async function fromYahoo(): Promise<VixReading | null> {
  // Yahoo's chart endpoint is unofficial and keyless; it can change or block
  // without notice, so FRED below is the fallback.
  const res = await fetchWithTimeout(
    YAHOO_URL,
    { headers: { "User-Agent": "Mozilla/5.0" }, next: { revalidate: 300 } },
    6_000,
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    chart?: {
      result?: {
        meta?: {
          regularMarketPrice?: number;
          chartPreviousClose?: number;
          previousClose?: number;
          regularMarketTime?: number;
          fiftyTwoWeekHigh?: number;
          fiftyTwoWeekLow?: number;
        };
        indicators?: { quote?: { close?: (number | null)[] }[] };
      }[];
    };
  };
  const result = json.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta || typeof meta.regularMarketPrice !== "number") return null;

  const closes = (result?.indicators?.quote?.[0]?.close ?? []).filter(
    (c): c is number => typeof c === "number",
  );
  // The last daily bar is today's, so the previous close is the one before it.
  const prev = closes.length >= 2 ? closes[closes.length - 2]! : (meta.previousClose ?? null);
  const value = meta.regularMarketPrice;
  const change = prev === null ? 0 : value - prev;
  return {
    value,
    change,
    changePct: prev ? (change / prev) * 100 : 0,
    yearHigh: meta.fiftyTwoWeekHigh ?? (closes.length ? Math.max(...closes) : null),
    yearLow: meta.fiftyTwoWeekLow ?? (closes.length ? Math.min(...closes) : null),
    source: "yahoo",
    asOf: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000) : new Date(),
  };
}

async function fromFred(): Promise<VixReading | null> {
  const res = await fetchWithTimeout(FRED_URL, { next: { revalidate: 3600 } }, 8_000);
  if (!res.ok) return null;
  const rows = (await res.text())
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(","))
    .filter(([, v]) => v !== undefined && v !== "." && Number.isFinite(Number(v)))
    .map(([d, v]) => ({ date: d!, value: Number(v) }));
  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  if (!last) return null;
  const year = rows.slice(-252).map((r) => r.value);
  const change = prev ? last.value - prev.value : 0;
  return {
    value: last.value,
    change,
    changePct: prev ? (change / prev.value) * 100 : 0,
    yearHigh: Math.max(...year),
    yearLow: Math.min(...year),
    source: "fred",
    asOf: new Date(`${last.date}T21:00:00Z`),
  };
}

/** Never throws: a missing VIX must not take the dashboard down. */
export async function getVix(): Promise<VixReading | null> {
  try {
    const yahoo = await fromYahoo();
    if (yahoo) return yahoo;
  } catch {
    // fall through to FRED
  }
  try {
    return await fromFred();
  } catch {
    return null;
  }
}
