/**
 * VIX reading guide. The bands are the commonly used rules of thumb, not
 * official Cboe thresholds, and the "what usually follows" notes describe
 * history in general — they are not predictions.
 */
export interface VixBand {
  key: "complacent" | "calm" | "elevated" | "fear" | "panic";
  label: string;
  /** Inclusive lower bound; the band runs up to the next band's min. */
  min: number;
  rangeLabel: string;
  meaning: string;
  usually: string;
  tone: "good" | "neutral" | "warn" | "bad";
}

export const VIX_BANDS: readonly VixBand[] = [
  {
    key: "complacent",
    label: "Very calm",
    min: 0,
    rangeLabel: "Under 12",
    meaning: "Traders expect almost no big moves. Few people are buying protection.",
    usually:
      "Often seen in long, quiet rallies. It can also mean people are too relaxed, so a surprise hits harder.",
    tone: "good",
  },
  {
    key: "calm",
    label: "Normal",
    min: 12,
    rangeLabel: "12 to 20",
    meaning: "Everyday market worry. Daily moves of about 1% or less are typical.",
    usually: "This is where the VIX spends most of its time. Nothing unusual is being priced in.",
    tone: "neutral",
  },
  {
    key: "elevated",
    label: "Nervous",
    min: 20,
    rangeLabel: "20 to 30",
    meaning: "Traders expect bigger swings. Something is worrying the market.",
    usually: "Common during pullbacks and uncertain news. Prices swing more, in both directions.",
    tone: "warn",
  },
  {
    key: "fear",
    label: "High fear",
    min: 30,
    rangeLabel: "30 to 40",
    meaning: "Real stress. Daily moves of 2% or more are common.",
    usually: "Seen in sell-offs and crises. Often near the worst of a drop, but it can stay high for weeks.",
    tone: "bad",
  },
  {
    key: "panic",
    label: "Panic",
    min: 40,
    rangeLabel: "Over 40",
    meaning: "Extreme fear. Forced selling and very large swings.",
    usually: "Rare. It happened in 2008, March 2020 and briefly in August 2024. Usually short-lived.",
    tone: "bad",
  },
];

export function vixBand(value: number): VixBand {
  let current = VIX_BANDS[0]!;
  for (const band of VIX_BANDS) {
    if (value >= band.min) current = band;
  }
  return current;
}

/**
 * VIX is quoted as an annualised percent. Dividing by sqrt(252) gives the
 * rough one-day move the options market is pricing in (one standard
 * deviation, so about two days in three stay inside it).
 */
export function impliedDailyMovePct(value: number): number {
  return value / Math.sqrt(252);
}
