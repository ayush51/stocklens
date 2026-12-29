import { forUser } from "@/lib/db/rls";
/** Messages per user per rolling 24h — each one is a paid API call (more with web search). */
export const DAILY_CHAT_LIMIT = 40;

const ACTION = "AI_CHAT_MESSAGE";

/**
 * Counts the user's chat messages in the last 24h from AuditLog (the one
 * place that survives across serverless instances) and, when under the cap,
 * records this one. Returns true when the user is over the limit.
 */
export async function recordChatMessageOrLimit(userId: string): Promise<boolean> {
  const db = forUser(userId);
  const membership = await db.workspaceMember.findFirst({ where: { userId }, select: { workspaceId: true } });
  if (!membership) return false; // no workspace to attribute it to — don't block on bookkeeping

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const used = await db.auditLog.count({ where: { userId, action: ACTION, createdAt: { gte: since } } });
  if (used >= DAILY_CHAT_LIMIT) return true;

  await db.auditLog.create({ data: { workspaceId: membership.workspaceId, userId, action: ACTION } });
  return false;
}
