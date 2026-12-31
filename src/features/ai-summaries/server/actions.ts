"use server";

import { z } from "zod";

import { requireUser } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  getOrGenerateFilingSummary,
  type FilingSummaryResult,
} from "@/features/ai-summaries/server/get-filing-summary";
import {
  getOrGenerateFinancialsSummary,
  type FinancialsSummaryResult,
} from "@/features/ai-summaries/server/get-financials-summary";

/**
 * User-triggered only — never runs automatically. Generation costs real
 * money against a real API key, so nothing summarizes a filing until a
 * signed-in user explicitly asks for it (requireUser() gate; this is
 * global reference data once written, but the action to spend money
 * generating it still requires being signed in).
 */
export async function generateFilingSummary(filingId: string): Promise<FilingSummaryResult | null> {
  const user = await requireUser();
  if (!z.string().uuid().safeParse(filingId).success)
    throw new AppError("VALIDATION_ERROR", "Invalid filing.");
  await enforceRateLimit(`ai:summary:${user.id}`, 30, 60 * 60);
  return getOrGenerateFilingSummary(filingId);
}

/** Same user-triggered-only reasoning as generateFilingSummary. */
export async function generateFinancialsSummary(companyId: string): Promise<FinancialsSummaryResult | null> {
  const user = await requireUser();
  if (!z.string().uuid().safeParse(companyId).success)
    throw new AppError("VALIDATION_ERROR", "Invalid company.");
  await enforceRateLimit(`ai:summary:${user.id}`, 30, 60 * 60);
  return getOrGenerateFinancialsSummary(companyId);
}
