import { NextResponse } from "next/server";

import { logger } from "@/lib/logger";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

/**
 * Receives Content-Security-Policy violation reports from browsers. Public
 * on purpose (browsers send these without cookies), so it is rate limited,
 * reads at most 4 KB, and logs only the few fields that explain a violation.
 */
export async function POST(request: Request) {
  const limit = await checkRateLimit(`csp-report:${clientIp(request.headers)}`, 30, 10 * 60);
  if (limit.allowed) {
    try {
      const raw = (await request.text()).slice(0, 4096);
      const body = JSON.parse(raw) as Record<string, Record<string, unknown> | undefined>;
      const report = body["csp-report"] ?? body;
      const pick = (k: string) =>
        typeof report?.[k] === "string" ? (report[k] as string).slice(0, 300) : undefined;
      logger.warn("csp_violation", {
        directive: pick("effective-directive") ?? pick("violated-directive") ?? pick("effectiveDirective"),
        blocked: pick("blocked-uri") ?? pick("blockedURL"),
        document: pick("document-uri") ?? pick("documentURL"),
      });
    } catch {
      // Malformed report: ignore.
    }
  }
  return new NextResponse(null, { status: 204 });
}
