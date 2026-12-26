import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson, lessonNote } from "@/db/schema";
import type { CourseLesson } from "@/lib/course";

/** Dates and numbers for the student dashboard and the progress page. Days are counted in India time. */

const TZ = "Asia/Kolkata";
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const shiftDay = (key: string, days: number) => new Date(Date.parse(`${key}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** 0 = Monday … 6 = Sunday */
const weekday = (key: string) => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;

/** "12 min", "1h 40m" */
export function minutes(sec: number) {
  const m = sec > 0 ? Math.max(1, Math.round(sec / 60)) : 0;
  return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m} min`;
}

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

/** Lessons finished in each of the last 6 weeks (Monday to Sunday), oldest first */
export function weeklyActivity(lessons: CourseLesson[], now: Date) {
  const today = dayKey(now);
  const monday = shiftDay(today, -weekday(today));
  const finished = lessons.flatMap((l) => (l.completedAt ? [dayKey(l.completedAt)] : []));
  return Array.from({ length: 6 }, (_, i) => {
    const start = shiftDay(monday, -7 * (5 - i));
    const end = shiftDay(start, 7);
    const current = i === 5;
    return { label: current ? "This wk" : shortDate.format(new Date(`${start}T00:00:00Z`)), count: finished.filter((k) => k >= start && k < end).length, current };
  });
}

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
