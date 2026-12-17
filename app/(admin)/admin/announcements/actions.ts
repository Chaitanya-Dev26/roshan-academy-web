"use server";

import { refresh } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { announcement } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import type { FormState } from "@/app/(admin)/admin/content/actions";

const schema = z.object({
  title: z.string().trim().min(2, "Title is too short").max(120, "Title is too long"),
  body: z.string().trim().max(2000, "Message is too long").default(""),
});

export async function postAnnouncement(_state: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse({ title: formData.get("title"), body: formData.get("body") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  await db.insert(announcement).values({ ...parsed.data, authorId: admin.id });
  refresh();
  return { saved: true };
}

export async function deleteAnnouncement(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  await db.delete(announcement).where(eq(announcement.id, id));
  refresh();
}
