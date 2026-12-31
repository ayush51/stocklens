import { prismaService } from "@/lib/db/prisma-service";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export interface RateLimitResult {
  allowed: boolean;
  /** Calls left in the current window (0 when blocked). */
  remaining: number;
}

/**
 * Fixed-window rate limiter backed by the RateLimit table. One atomic
 * INSERT ... ON CONFLICT statement both counts and resets the window, so
 * parallel requests cannot slip past the limit (the old count-then-insert
 * chat cap could). Uses the service-role client because the table has no
 * app_user grant.
 *
 * Fails closed: if the database call itself fails the request is refused,
 * since an attacker who can make it fail should not get unlimited calls.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  try {
    const rows = await prismaService.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "windowStart", "count")
      VALUES (${key}, now(), 1)
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}::double precision)
          THEN 1 ELSE "RateLimit"."count" + 1 END,
        "windowStart" = CASE
          WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${windowSeconds}::double precision)
          THEN now() ELSE "RateLimit"."windowStart" END
      RETURNING "count"`;
    const count = Number(rows[0]?.count ?? limit + 1);
    return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
  } catch (error) {
    logger.error("rate_limit_check_failed", { message: error instanceof Error ? error.message : "unknown" });
    return { allowed: false, remaining: 0 };
  }
}

/** Throws a RATE_LIMITED AppError when the caller is over the limit. */
export async function enforceRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  message = "Too many requests. Please try again later.",
): Promise<void> {
  const result = await checkRateLimit(key, limit, windowSeconds);
  if (!result.allowed) throw new AppError("RATE_LIMITED", message);
}

/** First hop of x-forwarded-for (Vercel sets it), else x-real-ip, else "unknown". */
export function clientIp(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
