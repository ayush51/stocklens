import { checkRateLimit } from "@/lib/rate-limit";

/** Messages per user per 24h window — each one is a paid API call (more with web search). */
export const DAILY_CHAT_LIMIT = 40;

const WINDOW_SECONDS = 24 * 60 * 60;

/**
 * Counts this message against the user's daily cap with one atomic database
 * statement (see src/lib/rate-limit.ts), so parallel requests can't slip past
 * the limit. The window starts at the user's first message and resets 24h
 * later. Returns true when the user is over the limit.
 */
export async function recordChatMessageOrLimit(userId: string): Promise<boolean> {
  const result = await checkRateLimit(`chat:${userId}`, DAILY_CHAT_LIMIT, WINDOW_SECONDS);
  return !result.allowed;
}
