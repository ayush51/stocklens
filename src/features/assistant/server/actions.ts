"use server";

import { requireUser } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { getAISummaryProvider } from "@/features/ai-summaries/server/get-provider";
import { buildPortfolioContext } from "@/features/assistant/server/build-context";
import { chatRequestSchema } from "@/features/assistant/validation/chat";
import { DAILY_CHAT_LIMIT, recordChatMessageOrLimit } from "@/features/assistant/server/chat-limit";

const PROMPT_VERSION = "portfolio-chat-v2-web";

/**
 * User-triggered only, same reasoning as the other AI actions — each call
 * costs real money against a real API key. Not cached: this is a live
 * conversation, and the context (real portfolio data) is rebuilt fresh
 * every call so the assistant is never reasoning from stale holdings.
 *
 * Failures come back as `{ error }` instead of throwing: in production
 * Next.js replaces a thrown server-action message with a generic
 * "error occurred in the Server Components render", which hid the real
 * reason (an exhausted Gemini quota) from the user.
 */
export async function sendChatMessage(input: unknown): Promise<{ reply: string } | { error: string }> {
  const user = await requireUser();

  const parsed = chatRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  try {
    const limited = await recordChatMessageOrLimit(user.id);
    if (limited) {
      return {
        error: `Daily limit of ${DAILY_CHAT_LIMIT} assistant messages reached. It resets 24 hours after your first message of the day.`,
      };
    }

    const context = await buildPortfolioContext(user.id);
    const provider = getAISummaryProvider();
    const result = await provider.chat({
      messages: parsed.data.messages,
      context,
      promptVersion: PROMPT_VERSION,
    });
    return { reply: result.content };
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    return { error: "The assistant couldn't respond. Please try again." };
  }
}
