"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { lessonProgress } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { watchableLesson } from "@/lib/course";

/** The "Mark complete" / "Mark as not done" button on a lesson. */
export async function setLessonComplete(lessonId: string, done: boolean) {
  const user = await requireUser();
  if (!z.uuid().safeParse(lessonId).success) return;
  if (!(await watchableLesson(user.id, user.role === "admin", lessonId))) return;

  const completedAt = done ? new Date() : null;
  await db
    .insert(lessonProgress)
    .values({ userId: user.id, lessonId, completedAt })
    .onConflictDoUpdate({ target: [lessonProgress.userId, lessonProgress.lessonId], set: { completedAt, updatedAt: new Date() } });
  refresh();
}
