"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { prismaService } from "@/lib/db/prisma-service";
import { AppError } from "@/lib/errors";
import { recordObservationSchema } from "@/features/company-metrics/validation/observation";
import {
  extractKpisForCompany,
  type ExtractKpisResult,
} from "@/features/company-metrics/server/extract-kpis";
import {
  proposeAndSaveMetricTemplate,
  type ProposeTemplateResult,
} from "@/features/company-metrics/server/propose-template";

/**
 * Records (or corrects, via upsert) one reported/manual value for a KPI
 * template item. Admin only (ADMIN_USER_IDS). MetricObservation is global reference data — like Company
 * or FinancialStatement, app_user has no write grant on it, so this goes
 * through the service client even though a signed-in user's action
 * triggered it. requireAdmin() is the gate (only the site owner may write
 * data every user sees), not a workspace-ownership check.
 */
export async function recordMetricObservation(input: unknown): Promise<void> {
  await requireAdmin();

  const parsed = recordObservationSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
  }

  const { templateItemId, ticker, fiscalYear, fiscalPeriod, value, source } = parsed.data;

  const item = await prismaService.companyMetricTemplateItem.findUnique({
    where: { id: templateItemId },
    include: { metricDefinition: true },
  });
  if (!item) {
    throw new AppError("NOT_FOUND", "Metric not found.");
  }

  await prismaService.metricObservation.upsert({
    where: { templateItemId_fiscalYear_fiscalPeriod: { templateItemId, fiscalYear, fiscalPeriod } },
    update: { value, unit: item.metricDefinition.unit, source: source || null, isManualOverride: true },
    create: {
      templateItemId,
      fiscalYear,
      fiscalPeriod,
      value,
      unit: item.metricDefinition.unit,
      source: source || null,
      confidence: "REPORTED",
      isManualOverride: true,
    },
  });

  revalidatePath(`/companies/${ticker}/kpis`);
}

/** User-triggered only — costs real money against a real API key each time. */
export async function extractKpisFromFiling(
  companyId: string,
  ticker: string,
): Promise<ExtractKpisResult | null> {
  const user = await requireAdmin();
  if (!(await checkRateLimit(`ai:kpis:${user.id}`, 20, 60 * 60)).allowed) {
    throw new AppError("RATE_LIMITED", "Too many requests. Try again later.");
  }
  const result = await extractKpisForCompany(companyId);
  if (result) {
    revalidatePath(`/companies/${ticker}/kpis`);
  }
  return result;
}

/** User-triggered only — costs real money against a real API key. */
export async function proposeKpiTemplate(companyId: string): Promise<ProposeTemplateResult> {
  const user = await requireAdmin();
  if (!(await checkRateLimit(`ai:template:${user.id}`, 20, 60 * 60)).allowed) {
    throw new AppError("RATE_LIMITED", "Too many requests. Try again later.");
  }
  const company = await prismaService.company.findUnique({
    where: { id: companyId },
    select: { ticker: true, name: true, sector: true, industry: true },
  });
  if (!company) throw new AppError("NOT_FOUND", "Company not found.");
  // Name and sector come from our own record, never from the client.
  const result = await proposeAndSaveMetricTemplate(
    companyId,
    company.ticker,
    company.name,
    company.sector,
    company.industry,
  );
  revalidatePath(`/companies/${company.ticker}/kpis`);
  return result;
}
