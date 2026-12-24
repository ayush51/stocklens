/** Turns Gemini's Google Search grounding metadata into a short, readable source list. */

export interface GroundingChunkLike {
  web?: { uri?: string | null; title?: string | null } | null;
}

const MAX_SOURCES = 5;

/**
 * De-duplicates by title (Gemini's chunks usually carry the site's domain as
 * the title and a redirect link as the uri), keeps the first few, and drops
 * anything without a usable https link — a source line the user can't open
 * is worse than none.
 */
export function formatGroundingSources(chunks: GroundingChunkLike[] | null | undefined): string {
  if (!chunks?.length) return "";
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    if (!uri || !uri.startsWith("https://")) continue;
    const title = (chunk.web?.title ?? "").trim() || new URL(uri).hostname;
    if (seen.has(title)) continue;
    seen.add(title);
    lines.push(`- ${title}: ${uri}`);
    if (lines.length === MAX_SOURCES) break;
  }
  return lines.length ? `\n\nSources (web search):\n${lines.join("\n")}` : "";
}
