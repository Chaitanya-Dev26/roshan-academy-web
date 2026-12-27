"use server";

import { refresh } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { problem } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

/** The admin has dealt with it. If it happens again, it shows up again. */
export async function markSolved(id: string): Promise<{ error?: string } | undefined> {
  const admin = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { error: "Unknown problem" };
  await db
    .update(problem)
    .set({ solvedAt: new Date(), solvedBy: admin.id })
    .where(and(eq(problem.id, id), isNull(problem.solvedAt)));
  refresh();
}
