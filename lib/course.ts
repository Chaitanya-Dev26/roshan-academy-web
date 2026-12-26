import "server-only";
import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson, lessonProgress } from "@/db/schema";
import { getAccess } from "@/lib/access";
import { lessonAccess, type Access, type LessonAccess } from "@/lib/access-rules";
import type { Tier, VideoStatus } from "@/lib/course-meta";

export type CourseLesson = {
  id: string;
  slug: string;
  title: string;
  description: string;
  href: string;
  durationSec: number | null;
  thumbnailUrl: string | null;
  bunnyVideoId: string | null;
  videoStatus: VideoStatus;
  isFreePreview: boolean;
  published: boolean;
  access: Exclude<LessonAccess, "hidden">;
  positionSec: number;
  completed: boolean;
  /** When the student finished it, for weekly activity */
  completedAt: Date | null;
  /** When the student last watched it, for "continue watching" */
  watchedAt: Date | null;
  moduleId: string;
  moduleTitle: string;
};

export type CourseModule = {
  id: string;
  slug: string;
  title: string;
  description: string;
  /** "What you'll learn", when the admin has written it */
  outcomes: string[];
  /** The module's own picture, else the first lesson's video thumbnail */
  coverUrl: string | null;
  minTier: Tier;
  published: boolean;
  lessons: CourseLesson[];
};

export type Course = { access: Access; modules: CourseModule[]; lessons: CourseLesson[] };

/** Address of a module's cover picture; `v` changes with every new picture, so browsers never show an old one */
export const coverUrl = (moduleId: string, updatedAt: Date) => `/api/covers/${moduleId}?v=${updatedAt.getTime()}`;

/** One item per line, blank lines dropped */
export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * The course as this viewer sees it: modules and lessons in order, each lesson marked watch/locked, with the
 * viewer's progress. Drafts are left out unless the viewer is an admin. Deduped per request.
 */
export const getCourse = cache(async (userId: string, isAdmin: boolean): Promise<Course> => {
  const [access, mods, progress] = await Promise.all([
    getAccess(userId),
    db.query.courseModule.findMany({
      where: isAdmin ? undefined : eq(courseModule.published, true),
      orderBy: [asc(courseModule.position)],
      with: {
        lessons: {
          where: isAdmin ? undefined : eq(lesson.published, true),
          orderBy: [asc(lesson.position)],
        },
        cover: { columns: { updatedAt: true } },
      },
    }),
    db
      .select({ lessonId: lessonProgress.lessonId, positionSec: lessonProgress.positionSec, completedAt: lessonProgress.completedAt, updatedAt: lessonProgress.updatedAt })
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId)),
  ]);

  const byLesson = new Map(progress.map((p) => [p.lessonId, p]));
  const modules: CourseModule[] = [];
  for (const m of mods) {
    const lessons: CourseLesson[] = [];
    for (const l of m.lessons) {
      const a = lessonAccess({ isAdmin, tier: access.tier, module: m, lesson: l });
      if (a === "hidden") continue;
      const p = byLesson.get(l.id);
      lessons.push({
        id: l.id,
        slug: l.slug,
        title: l.title,
        description: l.description,
        href: `/learn/${m.slug}/${l.slug}`,
        durationSec: l.durationSec,
        thumbnailUrl: l.thumbnailUrl,
        bunnyVideoId: l.bunnyVideoId,
        videoStatus: l.videoStatus,
        isFreePreview: l.isFreePreview,
        published: l.published,
        access: a,
        positionSec: p?.positionSec ?? 0,
        completed: Boolean(p?.completedAt),
        completedAt: p?.completedAt ?? null,
        watchedAt: p?.updatedAt ?? null,
        moduleId: m.id,
        moduleTitle: m.title,
      });
    }
    modules.push({
      id: m.id,
      slug: m.slug,
      title: m.title,
      description: m.description,
      outcomes: lines(m.outcomes),
      coverUrl: m.cover ? coverUrl(m.id, m.cover.updatedAt) : (lessons.find((l) => l.thumbnailUrl)?.thumbnailUrl ?? null),
      minTier: m.minTier,
      published: m.published,
      lessons,
    });
  }
  return { access, modules, lessons: modules.flatMap((m) => m.lessons) };
});

/**
 * Lesson lookup for writes (progress, mark complete): does this lesson exist and may this user watch it?
 * Returns the lesson's length so the saved position can be clamped.
 */
export async function watchableLesson(userId: string, isAdmin: boolean, lessonId: string) {
  const [row] = await db
    .select({
      durationSec: lesson.durationSec,
      isFreePreview: lesson.isFreePreview,
      published: lesson.published,
      minTier: courseModule.minTier,
      modulePublished: courseModule.published,
    })
    .from(lesson)
    .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
    .where(eq(lesson.id, lessonId))
    .limit(1);
  if (!row) return null;
  const { tier } = await getAccess(userId);
  const a = lessonAccess({ isAdmin, tier, module: { minTier: row.minTier, published: row.modulePublished }, lesson: row });
  return a === "watch" ? { durationSec: row.durationSec } : null;
}
