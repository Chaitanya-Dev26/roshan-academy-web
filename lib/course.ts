import "server-only";
import { cache } from "react";
import { asc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson, lessonProgress } from "@/db/schema";
import { getAccess } from "@/lib/access";
import { stillUrl } from "@/lib/bunny";
import { lessonAccess, type Access, type LessonAccess } from "@/lib/access-rules";
import { lines, type Tier, type VideoStatus } from "@/lib/course-meta";
import { goesLive } from "@/lib/lesson-state";

export type CourseLesson = {
  id: string;
  slug: string;
  title: string;
  description: string;
  href: string;
  durationSec: number | null;
  /** The lesson's own picture, else a frame from its video */
  thumbnailUrl: string | null;
  /** The same in a small size, for lists */
  thumbnailSmallUrl: string | null;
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
  /** The longer parts of the module's page. Empty when the admin hasn't written them. */
  outcomes: string[];
  about: string[];
  requirements: string[];
  audience: string[];
  /** The module's own picture, behind the title on its page */
  pictureUrl: string | null;
  /** The picture on cards: its own, else its first lesson's */
  coverUrl: string | null;
  minTier: Tier;
  published: boolean;
  /** For an admin who has the module open: how many of its sub modules students don't see */
  hidden?: number;
  lessons: CourseLesson[];
};

export type Course = { access: Access; modules: CourseModule[]; lessons: CourseLesson[] };

/** Addresses of the pictures in our own database; `v` changes with every new picture, so browsers never show an old one */
export const coverUrl = (moduleId: string, updatedAt: Date) => `/api/covers/${moduleId}?v=${updatedAt.getTime()}`;
export const lessonCoverUrl = (lessonId: string, updatedAt: Date, small = false) => `/api/covers/lesson/${lessonId}?${small ? "small=1&" : ""}v=${updatedAt.getTime()}`;

/**
 * The course as students see it: what's live, in order, each lesson marked watch/locked, with the viewer's progress.
 * An admin gets the same, with everything unlocked, and can also look at a page that's still hidden: pass the module
 * and lesson that are open, and they're in it as if they were live. Anything without a title yet is always left out.
 * Deduped per request.
 */
export const getCourse = cache(async (userId: string, isAdmin: boolean, moduleSlug?: string, lessonSlug?: string): Promise<Course> => {
  const looking = isAdmin && moduleSlug !== undefined;
  const [access, mods, progress] = await Promise.all([
    getAccess(userId),
    db.query.courseModule.findMany({
      where: looking ? or(eq(courseModule.published, true), eq(courseModule.slug, moduleSlug)) : eq(courseModule.published, true),
      orderBy: [asc(courseModule.position), asc(courseModule.createdAt)],
      with: {
        lessons: {
          where: looking ? undefined : eq(lesson.published, true),
          orderBy: [asc(lesson.position), asc(lesson.createdAt)],
          with: { cover: { columns: { updatedAt: true } } },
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
    if (!m.title) continue;
    const isOpen = looking && m.slug === moduleSlug;
    // A hidden module shows what publishing it would bring
    const live = new Set((m.published ? m.lessons.filter((l) => l.published) : goesLive(m.lessons.map((l) => ({ ...l, status: l.videoStatus })))).map((l) => l.id));
    const lessons: CourseLesson[] = [];
    for (const l of m.lessons) {
      if (!l.title || !(live.has(l.id) || (isOpen && l.slug === lessonSlug))) continue;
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
        thumbnailUrl: l.cover ? lessonCoverUrl(l.id, l.cover.updatedAt) : stillUrl(l.thumbnailUrl),
        thumbnailSmallUrl: l.cover ? lessonCoverUrl(l.id, l.cover.updatedAt, true) : stillUrl(l.thumbnailUrl),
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
    const pictureUrl = m.cover ? coverUrl(m.id, m.cover.updatedAt) : null;
    modules.push({
      id: m.id,
      slug: m.slug,
      title: m.title,
      description: m.description,
      outcomes: lines(m.outcomes),
      about: lines(m.about),
      requirements: lines(m.requirements),
      audience: lines(m.audience),
      pictureUrl,
      coverUrl: pictureUrl ?? lessons.find((l) => l.thumbnailUrl)?.thumbnailUrl ?? null,
      minTier: m.minTier,
      published: m.published,
      ...(isOpen && { hidden: m.lessons.filter((l) => !live.has(l.id)).length }),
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
