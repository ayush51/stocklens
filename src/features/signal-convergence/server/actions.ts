"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/admin";
import { AppError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { ingestAllSignalSources } from "@/features/signal-convergence/server/ingestion";

/**
 * On-demand ingestion trigger — this app has no background-job/scheduler
 * system (see CheckNowButton's identical reasoning for alerts), so this
 * is the same pattern: a real, authenticated, user-triggered run against
 * live data. Vercel Cron (see src/app/api/cron/signal-convergence/route.ts)
 * calls the same ingestAllSignalSources function on a schedule — this
 * button and the cron job are two triggers for one real code path, not
 * two different implementations.
 */
export async function triggerManualSignalRefresh() {
  const user = await requireAdmin();
  if (!(await checkRateLimit(`signal-refresh:${user.id}`, 6, 60 * 60)).allowed) {
    throw new AppError("RATE_LIMITED", "Refreshed too often. Try again later.");
  }
  const result = await ingestAllSignalSources();
  revalidatePath("/signal-convergence");
  return result;
}
