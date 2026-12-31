const FALLBACK = "/dashboard";

/**
 * Returns `next` only when it is a same-site path ("/something"); otherwise
 * the fallback. Blocks the tricks that turn `${origin}${next}` into an
 * off-site URL: "@evil.com", ".evil.com", "//evil.com", "/\evil.com",
 * "https://evil.com", and control characters.
 */
export function safeNextPath(next: string | null | undefined, fallback: string = FALLBACK): string {
  if (!next) return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  // Belt and braces: it must still resolve to the same origin.
  try {
    const base = "http://localhost";
    if (new URL(next, base).origin !== base) return fallback;
  } catch {
    return fallback;
  }
  return next;
}
