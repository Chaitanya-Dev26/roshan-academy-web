"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { lessonNote, lessonProgress } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { getCourse, watchableLesson } from "@/lib/course";
import { allow } from "@/lib/rate-limit";

async function markComplete(userId: string, lessonId: string, done: boolean) {
  const completedAt = done ? new Date() : null;
  await db
    .insert(lessonProgress)
    .values({ userId, lessonId, completedAt })
    .onConflictDoUpdate({ target: [lessonProgress.userId, lessonProgress.lessonId], set: { completedAt, updatedAt: new Date() } });
}

/** The "Mark complete" / "Mark as not done" button on a lesson. */
export async function setLessonComplete(lessonId: string, done: boolean) {
  const user = await requireUser();
  if (!z.uuid().safeParse(lessonId).success) return;
  if (!(await watchableLesson(user.id, user.role === "admin", lessonId))) return;
  await markComplete(user.id, lessonId, done);
  refresh();
}

/** "Complete & next": mark this lesson done, then open the next one in the course */
export async function completeAndNext(lessonId: string) {
  const user = await requireUser();
  if (!z.uuid().safeParse(lessonId).success) return;
  if (!(await watchableLesson(user.id, user.role === "admin", lessonId))) return;
  await markComplete(user.id, lessonId, true);
  // The next lesson is worked out here, not taken from the page, so the redirect only goes to real lessons
  const { lessons } = await getCourse(user.id, user.role === "admin");
  const at = lessons.findIndex((l) => l.id === lessonId);
  // Not in there: an admin is looking at one that's still hidden
  const next = at >= 0 ? lessons[at + 1] : undefined;
  if (next) redirect(next.href);
  refresh();
}

export type NoteState = { error?: string; saved?: number } | undefined;

const MAX_NOTES_PER_LESSON = 200;

const noteSchema = z.object({
  body: z.string().trim().min(1, "Write something first").max(2000, "Notes can be up to 2,000 characters"),
  positionSec: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(0).max(72 * 60 * 60).nullable()),
});

export async function addNote(lessonId: string, _state: NoteState, formData: FormData): Promise<NoteState> {
  const user = await requireUser();
  if (!z.uuid().safeParse(lessonId).success) return { error: "Lesson not found." };
  const parsed = noteSchema.safeParse({ body: formData.get("body"), positionSec: formData.get("positionSec") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Couldn't save the note." };
  const target = await watchableLesson(user.id, user.role === "admin", lessonId);
  if (!target) return { error: "You don't have access to this lesson." };
  if (!(await allow(`note:${user.id}`, { max: 30, windowSec: 60 }))) return { error: "That's a lot of notes at once. Wait a minute and try again." };

  const [{ n }] = await db.select({ n: count() }).from(lessonNote).where(and(eq(lessonNote.userId, user.id), eq(lessonNote.lessonId, lessonId)));
  if (n >= MAX_NOTES_PER_LESSON) return { error: `You can keep up to ${MAX_NOTES_PER_LESSON} notes per lesson.` };

  const positionSec = parsed.data.positionSec === null ? null : Math.min(parsed.data.positionSec, target.durationSec ?? parsed.data.positionSec);
  await db.insert(lessonNote).values({ userId: user.id, lessonId, positionSec, body: parsed.data.body });
  refresh();
  return { saved: Date.now() };
}

export async function deleteNote(noteId: string) {
  const user = await requireUser();
  if (!z.uuid().safeParse(noteId).success) return;
  // Only the note's owner can delete it
  await db.delete(lessonNote).where(and(eq(lessonNote.id, noteId), eq(lessonNote.userId, user.id)));
  refresh();
}
