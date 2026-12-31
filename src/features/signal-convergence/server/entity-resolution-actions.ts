"use server";

import { revalidatePath } from "next/cache";

import { z } from "zod";

import { requireAdmin } from "@/lib/auth/admin";
import { prismaService } from "@/lib/db/prisma-service";
import { AppError } from "@/lib/errors";

const idSchema = z.string().uuid();
const notesSchema = z.string().trim().max(500).optional();

function parseIds(...ids: string[]) {
  for (const id of ids) {
    if (!idSchema.safeParse(id).success) throw new AppError("VALIDATION_ERROR", "Invalid id.");
  }
}

/**
 * Admin only (ADMIN_USER_IDS): this writes global data every user shares.
 * Confirms a suggested (or manually chosen) company for a pending
 * EntityResolutionReview row, and — since this is a real human
 * confirmation, not a guess — also writes a verified CompanyAlias for
 * the raw name, so the same recipient/asset name resolves automatically
 * on every future ingestion run instead of landing back in review.
 */
export async function confirmEntityResolution(reviewId: string, companyId: string): Promise<void> {
  await requireAdmin();
  parseIds(reviewId, companyId);

  const review = await prismaService.entityResolutionReview.findUnique({ where: { id: reviewId } });
  if (!review) throw new AppError("NOT_FOUND", "Review entry not found.");

  await prismaService.$transaction([
    prismaService.entityResolutionReview.update({
      where: { id: reviewId },
      data: { status: "CONFIRMED", resolvedCompanyId: companyId, resolvedAt: new Date() },
    }),
    prismaService.companyAlias.upsert({
      where: { companyId_alias_aliasType: { companyId, alias: review.rawName, aliasType: "MANUAL_ALIAS" } },
      update: { verified: true },
      create: {
        companyId,
        alias: review.rawName,
        aliasType: "MANUAL_ALIAS",
        source: "entity_resolution_review",
        verified: true,
      },
    }),
  ]);

  revalidatePath("/signal-convergence/data-health");
}

export async function rejectEntityResolution(reviewId: string, notes?: string): Promise<void> {
  await requireAdmin();
  parseIds(reviewId);
  const parsedNotes = notesSchema.safeParse(notes);
  if (!parsedNotes.success) throw new AppError("VALIDATION_ERROR", "Notes must be 500 characters or fewer.");

  await prismaService.entityResolutionReview.update({
    where: { id: reviewId },
    data: { status: "REJECTED", resolvedAt: new Date(), notes: parsedNotes.data ?? null },
  });

  revalidatePath("/signal-convergence/data-health");
}
