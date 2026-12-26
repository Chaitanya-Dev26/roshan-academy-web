import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson, lessonNote } from "@/db/schema";
import type { CourseLesson } from "@/lib/course";
import { dayKey, lastWeeks, perWeek, shiftDay, weekday } from "@/lib/weeks";

/** Dates and numbers for the student dashboard and the progress page. Days are counted in India time. */

/** Lessons finished on each day of this week, Monday first */
export function weekDays(lessons: CourseLesson[], now: Date) {
  const today = dayKey(now);
  const monday = shiftDay(today, -weekday(today));
  const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return names.map((name, i) => {
    const key = shiftDay(monday, i);
    return { name, count: lessons.filter((l) => l.completedAt && dayKey(l.completedAt) === key).length, today: key === today, future: key > today };
  });
}

/** Lessons finished in each of the last `count` weeks (Monday to Sunday), oldest first */
export const weeklyActivity = (lessons: CourseLesson[], now: Date, count: number) =>
  perWeek(
    lastWeeks(now, count),
    lessons.flatMap((l) => (l.completedAt ? [{ day: dayKey(l.completedAt), value: 1 }] : [])),
  );

/** Time watched: full length of finished lessons, plus how far the student got in the rest */
export const watchedSeconds = (lessons: CourseLesson[]) => lessons.reduce((s, l) => s + (l.completed ? (l.durationSec ?? 0) : l.positionSec), 0);

/** The student's newest notes, with the lesson each one belongs to */
export function recentNotes(userId: string, limit: number) {
  return db
    .select({
      id: lessonNote.id,
      body: lessonNote.body,
      positionSec: lessonNote.positionSec,
      lessonTitle: lesson.title,
      lessonSlug: lesson.slug,
      moduleSlug: courseModule.slug,
    })
    .from(lessonNote)
    .innerJoin(lesson, eq(lesson.id, lessonNote.lessonId))
    .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
    .where(eq(lessonNote.userId, userId))
    .orderBy(desc(lessonNote.createdAt))
    .limit(limit);
}
