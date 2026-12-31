import { requireUser } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";

/** True when `userId` is in a comma-separated allow-list. An empty list admits nobody. */
export function isAdminUserId(userId: string, list: string | undefined): boolean {
  if (!list) return false;
  return list
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter(Boolean)
    .includes(userId.toLowerCase());
}

/**
 * For actions that write data shared by every user (entity matches, KPI
 * templates and values, congressional imports). Fails closed: with
 * ADMIN_USER_IDS unset, nobody can run them.
 */
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminUserId(user.id, env.ADMIN_USER_IDS)) {
    throw new AppError("FORBIDDEN", "Only the site owner can do that.");
  }
  return user;
}
