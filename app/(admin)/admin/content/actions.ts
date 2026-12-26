"use server";

import { after } from "next/server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray, isNotNull, max, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courseModule, lesson, lessonResource, moduleCover, tiers } from "@/db/schema";
import { bunnyEnabled } from "@/lib/env";
import { createVideo, deleteVideo, signUpload, type UploadTicket } from "@/lib/bunny";
import { syncFromBunny } from "@/lib/videos";
import { requireAdmin } from "@/lib/session";
import { SLUG_RE, slugify, type VideoStatus } from "@/lib/course-meta";
import { placeAt, uniqueSlug } from "@/lib/content-order";

/**
 * Admin-only mutations for modules, lessons and video uploads.
 * Every action re-checks the admin role: rendering the form on an admin page is not a security boundary.
 */

export type FormState = { error?: string; saved?: boolean } | undefined;
type Result = { error?: string };

const id = z.uuid();
const isId = (v: unknown): v is string => id.safeParse(v).success;

const title = z.string().trim().min(2, "Title is too short").max(120, "Title is too long");
const description = z.string().trim().max(2000, "Description is too long").default("");
/** Last part of the page address. Left empty: made from the title. */
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .transform((v) => v || undefined)
  .optional()
  .refine((v) => v === undefined || SLUG_RE.test(v), "The page address can only use a–z, 0–9 and dashes");
const checkbox = z.preprocess((v) => v === "on" || v === "true", z.boolean());

const newModuleSchema = z.object({ title, description, minTier: z.enum(tiers) });
const moduleSchema = newModuleSchema.extend({ slug, outcomes: z.string().trim().max(2000, "That's too long").default("") });
const lessonSchema = z.object({ title, slug, description, isFreePreview: checkbox, moduleId: id });

const fields = (formData: FormData) => Object.fromEntries(formData.entries());
const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form";

function isUniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const lessonSlugs = async (tx: Tx, moduleId: string, exceptId?: string) =>
  (
    await tx
      .select({ slug: lesson.slug })
      .from(lesson)
      .where(exceptId ? and(eq(lesson.moduleId, moduleId), ne(lesson.id, exceptId)) : eq(lesson.moduleId, moduleId))
  ).map((r) => r.slug);

// ---------------- Modules ----------------

/** New modules start as drafts. Opens the content page again with the module in place. */
export async function createModule(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = newModuleSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db.transaction(async (tx) => {
    const rows = await tx.select({ slug: courseModule.slug, position: courseModule.position }).from(courseModule).for("update");
    await tx.insert(courseModule).values({
      ...parsed.data,
      slug: uniqueSlug(parsed.data.title, rows.map((r) => r.slug), "module"),
      position: Math.max(0, ...rows.map((r) => r.position)) + 1,
    });
  });
  refresh();
  return { saved: true };
}

export async function updateModule(moduleId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  const parsed = moduleSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { slug: address, ...values } = parsed.data;
  try {
    await db
      .update(courseModule)
      .set({ ...values, slug: address ?? (slugify(values.title) || "module") })
      .where(eq(courseModule.id, moduleId));
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another module already uses that page address" };
    throw e;
  }
  refresh();
  return { saved: true };
}

export async function setModulePublished(moduleId: string, published: boolean): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  await db.update(courseModule).set({ published }).where(eq(courseModule.id, moduleId));
  refresh();
  return {};
}

/** Put a module at a new place in the course (0 = first) */
export async function placeModule(moduleId: string, index: number): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId) || !Number.isInteger(index)) return { error: "Unknown module" };
  await db.transaction(async (tx) => {
    const rows = await tx.select({ id: courseModule.id }).from(courseModule).orderBy(asc(courseModule.position), asc(courseModule.createdAt)).for("update");
    const item = rows.find((r) => r.id === moduleId);
    if (!item) return;
    // Renumber from 1, so gaps or doubles from older data are cleaned up too
    for (const [i, r] of placeAt(rows, item, index).entries()) await tx.update(courseModule).set({ position: i + 1 }).where(eq(courseModule.id, r.id));
  });
  refresh();
  return {};
}

export async function deleteModule(moduleId: string) {
  await requireAdmin();
  if (!isId(moduleId)) return;
  // Lessons are removed by the cascade; their videos have to be removed from Bunny separately
  const videos = await db
    .select({ videoId: lesson.bunnyVideoId })
    .from(lesson)
    .where(and(eq(lesson.moduleId, moduleId), isNotNull(lesson.bunnyVideoId)));
  await db.delete(courseModule).where(eq(courseModule.id, moduleId));
  removeFromBunny(videos.map((v) => v.videoId!));
  redirect("/admin/content");
}

const MAX_COVER_BYTES = 600 * 1024;

/** Picture type from the file's first bytes; the browser's claimed type isn't trusted */
function pictureType(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

/** Save a module's cover. The browser has already cropped it to 16:9 and shrunk it. */
export async function setModuleCover(moduleId: string, formData: FormData): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  const file = formData.get("cover");
  if (!(file instanceof Blob) || file.size === 0) return { error: "Choose a picture first." };
  if (file.size > MAX_COVER_BYTES) return { error: "That picture is too big. Try a smaller one." };
  const data = Buffer.from(await file.arrayBuffer());
  const contentType = pictureType(data);
  if (!contentType) return { error: "Use a JPG, PNG or WebP picture." };
  const [exists] = await db.select({ id: courseModule.id }).from(courseModule).where(eq(courseModule.id, moduleId)).limit(1);
  if (!exists) return { error: "Unknown module" };
  await db
    .insert(moduleCover)
    .values({ moduleId, contentType, data })
    .onConflictDoUpdate({ target: moduleCover.moduleId, set: { contentType, data, updatedAt: new Date() } });
  refresh();
  return {};
}

export async function removeModuleCover(moduleId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  await db.delete(moduleCover).where(eq(moduleCover.moduleId, moduleId));
  refresh();
  return {};
}

// ---------------- Lessons ----------------

export type NewLessons = { ok: true; lessons: { id: string; title: string }[] } | { ok: false; error: string };

/** Add draft lessons at the end of a module, in the order given (one per uploaded file, or a single empty one) */
export async function createLessons(moduleId: string, titles: string[]): Promise<NewLessons> {
  await requireAdmin();
  if (!isId(moduleId)) return { ok: false, error: "Choose a module first." };
  const parsed = z.array(title).min(1).max(50, "Add up to 50 lessons at a time").safeParse(titles);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const lessons = await db.transaction(async (tx) => {
    // Locking the module keeps two uploads at once from taking the same places
    const [mod] = await tx.select({ id: courseModule.id }).from(courseModule).where(eq(courseModule.id, moduleId)).for("update");
    if (!mod) return null;
    const [{ top }] = await tx.select({ top: max(lesson.position) }).from(lesson).where(eq(lesson.moduleId, moduleId));
    const taken = await lessonSlugs(tx, moduleId);
    const rows = parsed.data.map((t, i) => {
      const s = uniqueSlug(t, taken);
      taken.push(s);
      return { moduleId, title: t, slug: s, position: (top ?? 0) + 1 + i };
    });
    const created = await tx.insert(lesson).values(rows).returning({ id: lesson.id, title: lesson.title, position: lesson.position });
    return created.sort((a, b) => a.position - b.position);
  });
  if (!lessons) return { ok: false, error: "That module no longer exists." };
  refresh();
  return { ok: true, lessons: lessons.map(({ id, title }) => ({ id, title })) };
}

/** The "Add lesson" form: one lesson without a video yet */
export async function addLesson(moduleId: string, _: FormState, formData: FormData): Promise<FormState> {
  const r = await createLessons(moduleId, [String(formData.get("title") ?? "")]);
  return r.ok ? { saved: true } : { error: r.error };
}

export async function updateLesson(lessonId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown lesson" };
  const parsed = lessonSchema.safeParse(fields(formData));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { slug: address, moduleId, ...values } = parsed.data;
  const [current] = await db.select({ moduleId: lesson.moduleId }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  if (!current) return { error: "Unknown lesson" };
  try {
    await db
      .update(lesson)
      .set({ ...values, slug: address ?? (slugify(values.title) || "lesson") })
      .where(eq(lesson.id, lessonId));
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another lesson in this module already uses that page address" };
    throw e;
  }
  if (moduleId !== current.moduleId) {
    const moved = await moveLesson(lessonId, moduleId, Number.MAX_SAFE_INTEGER);
    if (moved.error) return moved;
    // The lesson's admin address includes its module
    redirect(`/admin/content/${moduleId}/${lessonId}`);
  }
  refresh();
  return { saved: true };
}

async function moveLesson(lessonId: string, moduleId: string, index: number): Promise<Result> {
  return db.transaction(async (tx) => {
    const [item] = await tx.select({ id: lesson.id, moduleId: lesson.moduleId, slug: lesson.slug }).from(lesson).where(eq(lesson.id, lessonId)).for("update");
    const [target] = await tx.select({ id: courseModule.id }).from(courseModule).where(eq(courseModule.id, moduleId)).for("update");
    if (!item || !target) return { error: "That lesson or module no longer exists." };
    if (item.moduleId !== moduleId) {
      const s = uniqueSlug(item.slug, await lessonSlugs(tx, moduleId, lessonId));
      await tx.update(lesson).set({ moduleId, slug: s }).where(eq(lesson.id, lessonId));
    }
    const rows = await tx.select({ id: lesson.id }).from(lesson).where(eq(lesson.moduleId, moduleId)).orderBy(asc(lesson.position), asc(lesson.createdAt));
    for (const [i, r] of placeAt(rows, { id: lessonId }, index).entries()) await tx.update(lesson).set({ position: i + 1 }).where(eq(lesson.id, r.id));
    return {};
  });
}

/** Put a lesson at a new place, in its own module or another one (0 = first) */
export async function placeLesson(lessonId: string, moduleId: string, index: number): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId) || !isId(moduleId) || !Number.isInteger(index)) return { error: "Unknown lesson" };
  const result = await moveLesson(lessonId, moduleId, index);
  refresh();
  return result;
}

export async function setLessonPublished(lessonId: string, published: boolean): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown lesson" };
  await db.update(lesson).set({ published }).where(eq(lesson.id, lessonId));
  refresh();
  return {};
}

/** Publish every draft in a module whose video is ready */
export async function publishReady(moduleId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  await db
    .update(lesson)
    .set({ published: true })
    .where(and(eq(lesson.moduleId, moduleId), eq(lesson.videoStatus, "ready"), eq(lesson.published, false)));
  refresh();
  return {};
}

export async function deleteLesson(lessonId: string) {
  await requireAdmin();
  if (!isId(lessonId)) return;
  const [row] = await db.delete(lesson).where(eq(lesson.id, lessonId)).returning({ moduleId: lesson.moduleId, videoId: lesson.bunnyVideoId });
  if (row?.videoId) removeFromBunny([row.videoId]);
  redirect("/admin/content");
}

// ---------------- Video upload ----------------

export type StartUploadResult = { ok: true; ticket: UploadTicket; title: string } | { ok: false; error: string };

/**
 * Create a Bunny video for this lesson and return a short-lived signed permission for the browser to upload
 * the file straight to Bunny (TUS). The API key never leaves the server.
 * An upload that stopped half-way gets the same video back, so it can continue instead of starting over.
 * Replacing a finished video deletes the old one from Bunny.
 */
export async function startUpload(lessonId: string): Promise<StartUploadResult> {
  await requireAdmin();
  if (!bunnyEnabled) return { ok: false, error: "Video uploads aren't connected yet." };
  if (!isId(lessonId)) return { ok: false, error: "Unknown lesson" };

  const [row] = await db
    .select({ title: lesson.title, videoId: lesson.bunnyVideoId, status: lesson.videoStatus, moduleTitle: courseModule.title })
    .from(lesson)
    .innerJoin(courseModule, eq(lesson.moduleId, courseModule.id))
    .where(eq(lesson.id, lessonId))
    .limit(1);
  if (!row) return { ok: false, error: "This lesson no longer exists." };

  const videoTitle = `${row.moduleTitle} · ${row.title}`;
  if (row.videoId && row.status === "uploading") return { ok: true, ticket: signUpload(row.videoId), title: videoTitle };

  let videoId: string;
  try {
    videoId = (await createVideo(videoTitle)).guid;
  } catch (e) {
    console.error("[bunny] create video failed", e);
    return { ok: false, error: "Couldn't reach the video service. Try again in a minute." };
  }

  await db
    .update(lesson)
    .set({ bunnyVideoId: videoId, videoStatus: "uploading", encodeProgress: 0, durationSec: null, thumbnailUrl: null })
    .where(eq(lesson.id, lessonId));
  if (row.videoId) removeFromBunny([row.videoId]);
  refresh();

  return { ok: true, ticket: signUpload(videoId), title: videoTitle };
}

/** Called by the browser when the TUS upload finishes; Bunny then starts encoding. */
export async function finishUpload(lessonId: string, videoId: string) {
  await requireAdmin();
  if (!isId(lessonId)) return;
  await db
    .update(lesson)
    .set({ videoStatus: "processing" })
    .where(and(eq(lesson.id, lessonId), eq(lesson.bunnyVideoId, videoId), eq(lesson.videoStatus, "uploading")));
  refresh();
}

export type VideoState = { lessonId: string; status: VideoStatus; progress: number };

/** Ask Bunny how far these lessons' videos are (the admin pages poll this; webhooks can't reach localhost). */
export async function checkVideos(lessonIds: string[]): Promise<VideoState[]> {
  await requireAdmin();
  const ids = lessonIds.filter(isId).slice(0, 50);
  if (!bunnyEnabled || ids.length === 0) return [];
  const load = () =>
    db.select({ lessonId: lesson.id, videoId: lesson.bunnyVideoId, status: lesson.videoStatus, progress: lesson.encodeProgress }).from(lesson).where(inArray(lesson.id, ids));

  const before = await load();
  await Promise.all(
    before
      .filter((r) => r.videoId && (r.status === "uploading" || r.status === "processing"))
      .map((r) => syncFromBunny(r.videoId!).catch((e) => console.error("[bunny] status check failed", e))),
  );
  const now = await load();
  if (now.some((r) => r.status !== before.find((b) => b.lessonId === r.lessonId)?.status)) refresh();
  return now.map(({ lessonId, status, progress }) => ({ lessonId, status, progress }));
}

/** Remove the lesson's video from Bunny and from the lesson */
export async function removeVideo(lessonId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown lesson" };
  const [row] = await db.select({ videoId: lesson.bunnyVideoId }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  await db
    .update(lesson)
    .set({ bunnyVideoId: null, videoStatus: "none", encodeProgress: 0, durationSec: null, thumbnailUrl: null })
    .where(eq(lesson.id, lessonId));
  if (row?.videoId) removeFromBunny([row.videoId]);
  refresh();
  return {};
}

/** Best-effort cleanup in Bunny, after the response is sent */
function removeFromBunny(videoIds: string[]) {
  // The demo database (scripts/demo.sh) shares one real video between all its lessons: never delete it
  if (!bunnyEnabled || videoIds.length === 0 || process.env.DEMO_DB === "1") return;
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
  if (!isId(lessonId)) return { error: "Lesson not found." };
  const parsed = resourceSchema.safeParse({ title: formData.get("title"), url: formData.get("url") });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const [exists] = await db.select({ id: lesson.id }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  if (!exists) return { error: "Lesson not found." };
  await db.insert(lessonResource).values({ lessonId, ...parsed.data });
  refresh();
  return { saved: true };
}

export async function deleteResource(resourceId: string) {
  await requireAdmin();
  if (!isId(resourceId)) return;
  await db.delete(lessonResource).where(eq(lessonResource.id, resourceId));
  refresh();
}
