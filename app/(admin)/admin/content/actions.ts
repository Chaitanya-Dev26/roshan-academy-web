"use server";

import { after } from "next/server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, gt, isNotNull, lt, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courseModule, lesson, lessonResource, tiers } from "@/db/schema";
import { bunnyEnabled } from "@/lib/env";
import { createVideo, deleteVideo, signUpload, type UploadTicket } from "@/lib/bunny";
import { syncFromBunny } from "@/lib/videos";
import { requireAdmin } from "@/lib/session";
import { SLUG_RE, slugify } from "@/lib/course-meta";

/**
 * Admin-only mutations for modules, lessons and video uploads.
 * Every action re-checks the admin role: rendering the form on an admin page is not a security boundary.
 */

export type FormState = { error?: string; saved?: boolean } | undefined;

const id = z.uuid();

const baseFields = {
  title: z.string().trim().min(2, "Title is too short").max(120, "Title is too long"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(80)
    .transform((v) => v || undefined)
    .optional()
    .refine((v) => v === undefined || SLUG_RE.test(v), "URL name can only use a–z, 0–9 and dashes"),
  description: z.string().trim().max(2000, "Description is too long").default(""),
  published: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
};

const moduleSchema = z.object({ ...baseFields, minTier: z.enum(tiers) });
const lessonSchema = z.object({ ...baseFields, isFreePreview: z.preprocess((v) => v === "on" || v === "true", z.boolean()) });

function fields(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

function firstError(e: z.ZodError) {
  return e.issues[0]?.message ?? "Please check the form";
}

function isUniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

// ---------------- Modules ----------------

export async function createModule(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = moduleSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { title, slug, description, minTier, published } = parsed.data;

  let createdId: string;
  try {
    const [{ top }] = await db.select({ top: max(courseModule.position) }).from(courseModule);
    const [row] = await db
      .insert(courseModule)
      .values({ title, slug: slug ?? slugify(title), description, minTier, published, position: (top ?? 0) + 1 })
      .returning({ id: courseModule.id });
    createdId = row.id;
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another module already uses that URL name" };
    throw e;
  }
  redirect(`/admin/content/${createdId}`);
}

export async function updateModule(moduleId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!id.safeParse(moduleId).success) return { error: "Unknown module" };
  const parsed = moduleSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { title, slug, description, minTier, published } = parsed.data;
  try {
    await db
      .update(courseModule)
      .set({ title, slug: slug ?? slugify(title), description, minTier, published })
      .where(eq(courseModule.id, moduleId));
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another module already uses that URL name" };
    throw e;
  }
  refresh();
  return { saved: true };
}

export async function setModulePublished(moduleId: string, published: boolean) {
  await requireAdmin();
  if (!id.safeParse(moduleId).success) return;
  await db.update(courseModule).set({ published }).where(eq(courseModule.id, moduleId));
  refresh();
}

/** Swap a module with its neighbour above or below */
export async function moveModule(moduleId: string, direction: "up" | "down") {
  await requireAdmin();
  if (!id.safeParse(moduleId).success) return;
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(courseModule).where(eq(courseModule.id, moduleId)).for("update");
    if (!current) return;
    const [neighbour] = await tx
      .select()
      .from(courseModule)
      .where(direction === "up" ? lt(courseModule.position, current.position) : gt(courseModule.position, current.position))
      .orderBy(direction === "up" ? desc(courseModule.position) : asc(courseModule.position))
      .limit(1)
      .for("update");
    if (!neighbour) return;
    await tx.update(courseModule).set({ position: neighbour.position }).where(eq(courseModule.id, current.id));
    await tx.update(courseModule).set({ position: current.position }).where(eq(courseModule.id, neighbour.id));
  });
  refresh();
}

export async function deleteModule(moduleId: string) {
  await requireAdmin();
  if (!id.safeParse(moduleId).success) return;
  // Lessons are removed by the cascade; their videos have to be removed from Bunny separately
  const videos = await db
    .select({ videoId: lesson.bunnyVideoId })
    .from(lesson)
    .where(and(eq(lesson.moduleId, moduleId), isNotNull(lesson.bunnyVideoId)));
  await db.delete(courseModule).where(eq(courseModule.id, moduleId));
  removeFromBunny(videos.map((v) => v.videoId!));
  redirect("/admin/content");
}

// ---------------- Lessons ----------------

export async function createLesson(moduleId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!id.safeParse(moduleId).success) return { error: "Unknown module" };
  const parsed = lessonSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { title, slug, description, published, isFreePreview } = parsed.data;

  let createdId: string;
  try {
    const [{ top }] = await db.select({ top: max(lesson.position) }).from(lesson).where(eq(lesson.moduleId, moduleId));
    const [row] = await db
      .insert(lesson)
      .values({ moduleId, title, slug: slug ?? slugify(title), description, published, isFreePreview, position: (top ?? 0) + 1 })
      .returning({ id: lesson.id });
    createdId = row.id;
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another lesson in this module already uses that URL name" };
    throw e;
  }
  redirect(`/admin/content/${moduleId}/${createdId}`);
}

export async function updateLesson(lessonId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!id.safeParse(lessonId).success) return { error: "Unknown lesson" };
  const parsed = lessonSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { title, slug, description, published, isFreePreview } = parsed.data;
  try {
    await db
      .update(lesson)
      .set({ title, slug: slug ?? slugify(title), description, published, isFreePreview })
      .where(eq(lesson.id, lessonId));
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another lesson in this module already uses that URL name" };
    throw e;
  }
  refresh();
  return { saved: true };
}

export async function setLessonPublished(lessonId: string, published: boolean) {
  await requireAdmin();
  if (!id.safeParse(lessonId).success) return;
  await db.update(lesson).set({ published }).where(eq(lesson.id, lessonId));
  refresh();
}

export async function moveLesson(lessonId: string, direction: "up" | "down") {
  await requireAdmin();
  if (!id.safeParse(lessonId).success) return;
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(lesson).where(eq(lesson.id, lessonId)).for("update");
    if (!current) return;
    const [neighbour] = await tx
      .select()
      .from(lesson)
      .where(
        and(
          eq(lesson.moduleId, current.moduleId),
          direction === "up" ? lt(lesson.position, current.position) : gt(lesson.position, current.position),
        ),
      )
      .orderBy(direction === "up" ? desc(lesson.position) : asc(lesson.position))
      .limit(1)
      .for("update");
    if (!neighbour) return;
    await tx.update(lesson).set({ position: neighbour.position }).where(eq(lesson.id, current.id));
    await tx.update(lesson).set({ position: current.position }).where(eq(lesson.id, neighbour.id));
  });
  refresh();
}

export async function deleteLesson(lessonId: string) {
  await requireAdmin();
  if (!id.safeParse(lessonId).success) return;
  const [row] = await db
    .delete(lesson)
    .where(eq(lesson.id, lessonId))
    .returning({ moduleId: lesson.moduleId, videoId: lesson.bunnyVideoId });
  if (!row) redirect("/admin/content");
  if (row.videoId) removeFromBunny([row.videoId]);
  redirect(`/admin/content/${row.moduleId}`);
}

// ---------------- Video upload ----------------

export type StartUploadResult = { ok: true; ticket: UploadTicket; title: string } | { ok: false; error: string };

/**
 * Create a Bunny video for this lesson and return a short-lived signed permission for the browser to upload
 * the file straight to Bunny (TUS). The API key never leaves the server.
 * Replacing a video deletes the old one from Bunny.
 */
export async function startUpload(lessonId: string): Promise<StartUploadResult> {
  await requireAdmin();
  if (!bunnyEnabled) return { ok: false, error: "Bunny Stream isn't connected yet. Add the BUNNY_STREAM_* keys to .env.local." };
  if (!id.safeParse(lessonId).success) return { ok: false, error: "Unknown lesson" };

  const [row] = await db
    .select({ title: lesson.title, oldVideoId: lesson.bunnyVideoId, moduleTitle: courseModule.title })
    .from(lesson)
    .innerJoin(courseModule, eq(lesson.moduleId, courseModule.id))
    .where(eq(lesson.id, lessonId))
    .limit(1);
  if (!row) return { ok: false, error: "Unknown lesson" };

  const title = `${row.moduleTitle} · ${row.title}`;
  let videoId: string;
  try {
    videoId = (await createVideo(title)).guid;
  } catch (e) {
    console.error("[bunny] create video failed", e);
    return { ok: false, error: "Couldn't reach Bunny Stream. Check the API key and library id, then try again." };
  }

  await db
    .update(lesson)
    .set({ bunnyVideoId: videoId, videoStatus: "uploading", encodeProgress: 0, durationSec: null, thumbnailUrl: null })
    .where(eq(lesson.id, lessonId));
  if (row.oldVideoId) removeFromBunny([row.oldVideoId]);

  return { ok: true, ticket: signUpload(videoId), title };
}

/** Called by the browser when the TUS upload finishes; Bunny then starts encoding. */
export async function finishUpload(lessonId: string, videoId: string) {
  await requireAdmin();
  if (!id.safeParse(lessonId).success) return;
  await db
    .update(lesson)
    .set({ videoStatus: "processing" })
    .where(and(eq(lesson.id, lessonId), eq(lesson.bunnyVideoId, videoId), eq(lesson.videoStatus, "uploading")));
  refresh();
}

export type VideoState = { status: string; progress: number };

/** Ask Bunny for the latest encoding status (polled by the admin page; webhooks can't reach localhost). */
export async function checkVideoStatus(lessonId: string): Promise<VideoState | null> {
  await requireAdmin();
  if (!bunnyEnabled || !id.safeParse(lessonId).success) return null;
  const [row] = await db
    .select({ videoId: lesson.bunnyVideoId, status: lesson.videoStatus })
    .from(lesson)
    .where(eq(lesson.id, lessonId))
    .limit(1);
  if (!row?.videoId) return null;
  try {
    await syncFromBunny(row.videoId);
  } catch (e) {
    console.error("[bunny] status check failed", e);
  }
  const [after_] = await db
    .select({ status: lesson.videoStatus, progress: lesson.encodeProgress })
    .from(lesson)
    .where(eq(lesson.id, lessonId))
    .limit(1);
  if (after_ && after_.status !== row.status) refresh();
  return after_ ?? null;
}

/** Remove the lesson's video from Bunny and from the lesson */
export async function removeVideo(lessonId: string) {
  await requireAdmin();
  if (!id.safeParse(lessonId).success) return;
  const [row] = await db.select({ videoId: lesson.bunnyVideoId }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  await db
    .update(lesson)
    .set({ bunnyVideoId: null, videoStatus: "none", encodeProgress: 0, durationSec: null, thumbnailUrl: null })
    .where(eq(lesson.id, lessonId));
  if (row?.videoId) removeFromBunny([row.videoId]);
  refresh();
}

/** Best-effort cleanup in Bunny, after the response is sent */
function removeFromBunny(videoIds: string[]) {
  if (!bunnyEnabled || videoIds.length === 0) return;
  after(async () => {
    for (const v of videoIds) {
      await deleteVideo(v).catch((e) => console.error(`[bunny] delete ${v} failed`, e));
    }
  });
}

// ---------- Downloads (links to files hosted elsewhere) ----------

const resourceSchema = z.object({
  title: z.string().trim().min(2, "Name is too short").max(120, "Name is too long"),
  url: z
    .string()
    .trim()
    .max(2000, "Link is too long")
    .pipe(z.url({ protocol: /^https$/, error: "Paste a full link starting with https://" })),
});

export async function addResource(lessonId: string, _state: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!id.safeParse(lessonId).success) return { error: "Lesson not found." };
  const parsed = resourceSchema.safeParse({ title: formData.get("title"), url: formData.get("url") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const [exists] = await db.select({ id: lesson.id }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  if (!exists) return { error: "Lesson not found." };
  await db.insert(lessonResource).values({ lessonId, ...parsed.data });
  refresh();
  return { saved: true };
}

export async function deleteResource(resourceId: string) {
  await requireAdmin();
  if (!id.safeParse(resourceId).success) return;
  await db.delete(lessonResource).where(eq(lessonResource.id, resourceId));
  refresh();
}
