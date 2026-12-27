"use server";

import { after } from "next/server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray, max, ne, notInArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courseModule, lesson, lessonCover, lessonResource, moduleCover, tiers } from "@/db/schema";
import { bunnyEnabled } from "@/lib/env";
import { createVideo, embedUrl, signUpload, type UploadTicket } from "@/lib/bunny";
import { bunnyWorks, solved, tellBunny } from "@/lib/problems";
import { deleteVideos, noNextVideo, showPicture, syncFromBunny, VIDEO_PROBLEMS } from "@/lib/videos";
import { requireAdmin } from "@/lib/session";
import { lines, SLUG_RE, type VideoStatus } from "@/lib/course-meta";
import { madeFrom, placeAt, uniqueSlug } from "@/lib/content-order";
import { isBlankModule } from "@/lib/admin";

/**
 * Admin-only changes to modules, sub modules ("lessons" in the code) and their videos.
 * Every action re-checks the admin role: showing a button on an admin page is not a security boundary.
 * Texts save themselves while they're being typed, so saveModule and saveLesson take only what changed.
 */

export type FormState = { error?: string; saved?: boolean } | undefined;
type Result = { error?: string };

const isId = (v: unknown): v is string => z.uuid().safeParse(v).success;
const areIds = (v: unknown): v is string[] => z.array(z.uuid()).max(1000).safeParse(v).success;
const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Please check what you typed";

const title = z.string().trim().min(1, "Add a title").max(120, "That title is too long");
const text = (max: number) => z.string().trim().max(max, "That text is too long");
/** A list, one point per line */
const points = text(4000).transform((v) => lines(v).join("\n"));
/** Last part of the page's address */
const slug = z.string().trim().toLowerCase().max(80).regex(SLUG_RE, "The page address can only use a–z, 0–9 and dashes");

const moduleChanges = z
  .strictObject({ title, slug, description: text(2000), outcomes: points, about: text(6000), requirements: points, audience: points, minTier: z.enum(tiers) })
  .partial();
const lessonChanges = z.strictObject({ title, slug, description: text(2000), isFreePreview: z.boolean() }).partial();
export type ModuleChanges = z.input<typeof moduleChanges>;
export type LessonChanges = z.input<typeof lessonChanges>;

function isUniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ---------------- Modules ----------------

/**
 * "New module": opens the editor on an empty, hidden one at the end of the course. One that was opened before and left
 * empty is used again, so clicking around never fills the course with nameless modules.
 */
export async function startModule() {
  await requireAdmin();
  const moduleId = await db.transaction(async (tx) => {
    const rows = await tx.query.courseModule.findMany({ with: { cover: { columns: { moduleId: true } }, lessons: { columns: { id: true } } } });
    const blank = rows.find(isBlankModule);
    if (blank) return blank.id;
    const [created] = await tx
      .insert(courseModule)
      .values({ title: "", slug: uniqueSlug("", rows.map((r) => r.slug), "module"), position: Math.max(0, ...rows.map((r) => r.position)) + 1 })
      .returning({ id: courseModule.id });
    return created!.id;
  });
  redirect(`/admin/content/${moduleId}`);
}

/** A hidden module's address follows its title. Once it's live the address stays, so links keep working. */
export async function saveModule(moduleId: string, changes: ModuleChanges): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  const parsed = moduleChanges.safeParse(changes);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const values = parsed.data;
  if (Object.keys(values).length === 0) return {};
  try {
    await db.transaction(async (tx) => {
      const rows = await tx.select({ id: courseModule.id, slug: courseModule.slug, title: courseModule.title, published: courseModule.published }).from(courseModule);
      const now = rows.find((r) => r.id === moduleId);
      if (!now) return; // Deleted in the meantime: nothing left to save
      if (values.title && !values.slug && !now.published && madeFrom(now.slug, now.title, "module"))
        values.slug = uniqueSlug(values.title, rows.filter((r) => r !== now).map((r) => r.slug), "module");
      await tx.update(courseModule).set(values).where(eq(courseModule.id, moduleId));
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another module already uses that page address" };
    throw e;
  }
  refresh();
  return {};
}

/**
 * Show a module to students, with exactly the sub modules that were ticked. One that was live before and isn't ticked
 * now is hidden, so students get what the dialog said.
 */
export async function publishModule(moduleId: string, lessonIds: string[]): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId) || !areIds(lessonIds)) return { error: "Unknown module" };
  const result = await db.transaction(async (tx): Promise<Result> => {
    const [m] = await tx.select({ title: courseModule.title }).from(courseModule).where(eq(courseModule.id, moduleId)).for("update");
    if (!m) return { error: "That module no longer exists." };
    if (!m.title) return { error: "Give the module a title first." };
    await tx.update(courseModule).set({ published: true }).where(eq(courseModule.id, moduleId));
    await tx.update(lesson).set({ published: false }).where(and(eq(lesson.moduleId, moduleId), eq(lesson.published, true), notInArray(lesson.id, lessonIds)));
    await tx.update(lesson).set({ published: true }).where(and(eq(lesson.moduleId, moduleId), eq(lesson.published, false), inArray(lesson.id, lessonIds), ne(lesson.title, "")));
    return {};
  });
  refresh();
  return result;
}

/** Students no longer see it. Which sub modules were live is kept, and ticked again the next time. */
export async function hideModule(moduleId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  await db.update(courseModule).set({ published: false }).where(eq(courseModule.id, moduleId));
  refresh();
  return {};
}

/** Show some sub modules of a live module, all with a finished video */
export async function publishLessons(moduleId: string, lessonIds: string[]): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId) || !areIds(lessonIds)) return { error: "Unknown module" };
  await db
    .update(lesson)
    .set({ published: true })
    .where(and(eq(lesson.moduleId, moduleId), inArray(lesson.id, lessonIds), eq(lesson.videoStatus, "ready"), ne(lesson.title, "")));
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
  // Its sub modules are removed by the cascade; their videos have to be removed from Bunny separately
  const videos = await db.select({ videoId: lesson.bunnyVideoId, nextId: lesson.nextVideoId }).from(lesson).where(eq(lesson.moduleId, moduleId));
  await db.delete(courseModule).where(eq(courseModule.id, moduleId));
  after(() => deleteVideos(videos.flatMap((v) => [v.videoId, v.nextId])));
  // Without this the browser would keep the pages it already has, the deleted one included
  refresh();
  redirect("/admin/content");
}

// ---------------- Pictures ----------------

const MAX_PICTURE_BYTES = 600 * 1024;

/** Picture type from the file's first bytes; the browser's claimed type isn't trusted */
function pictureType(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

/** A picture from the form. The browser has already cropped it to 16:9 and shrunk it (lib/picture-file.ts). */
async function readPicture(file: FormDataEntryValue | null): Promise<{ data: Buffer; contentType: string } | { error: string }> {
  if (!(file instanceof Blob) || file.size === 0) return { error: "Choose a picture first." };
  if (file.size > MAX_PICTURE_BYTES) return { error: "That picture is too big. Try a smaller one." };
  const data = Buffer.from(await file.arrayBuffer());
  const contentType = pictureType(data);
  return contentType ? { data, contentType } : { error: "Use a JPG, PNG or WebP picture." };
}

/** The picture behind a module's title, also on its card */
export async function setModulePicture(moduleId: string, form: FormData): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  const picture = await readPicture(form.get("large"));
  if ("error" in picture) return picture;
  const [exists] = await db.select({ id: courseModule.id }).from(courseModule).where(eq(courseModule.id, moduleId)).limit(1);
  if (!exists) return { error: "That module no longer exists." };
  await db
    .insert(moduleCover)
    .values({ moduleId, ...picture })
    .onConflictDoUpdate({ target: moduleCover.moduleId, set: { ...picture, updatedAt: new Date() } });
  refresh();
  return {};
}

export async function removeModulePicture(moduleId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  await db.delete(moduleCover).where(eq(moduleCover.moduleId, moduleId));
  refresh();
  return {};
}

/** A sub module's picture: in the lists, and in the player before the video starts */
export async function setLessonPicture(lessonId: string, form: FormData): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown sub module" };
  const [large, small] = [await readPicture(form.get("large")), await readPicture(form.get("small"))];
  if ("error" in large) return large;
  if ("error" in small) return small;
  const [exists] = await db.select({ id: lesson.id }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  if (!exists) return { error: "That sub module no longer exists." };
  const values = { contentType: large.contentType, data: large.data, small: small.data };
  await db
    .insert(lessonCover)
    .values({ lessonId, ...values })
    .onConflictDoUpdate({ target: lessonCover.lessonId, set: { ...values, updatedAt: new Date() } });
  after(() => showPicture(lessonId));
  refresh();
  return {};
}

export async function removeLessonPicture(lessonId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown sub module" };
  await db.delete(lessonCover).where(eq(lessonCover.lessonId, lessonId));
  after(() => showPicture(lessonId, true));
  refresh();
  return {};
}

// ---------------- Sub modules ----------------

const slugsIn = async (tx: Tx, moduleId: string, exceptId?: string) =>
  (
    await tx
      .select({ slug: lesson.slug })
      .from(lesson)
      .where(exceptId ? and(eq(lesson.moduleId, moduleId), ne(lesson.id, exceptId)) : eq(lesson.moduleId, moduleId))
  ).map((r) => r.slug);

export type NewLessons = { ok: true; lessons: { id: string; title: string }[] } | { ok: false; error: string };

/** Add sub modules at the end of a module, in the order given: one per chosen video file */
export async function createLessons(moduleId: string, titles: string[]): Promise<NewLessons> {
  await requireAdmin();
  if (!isId(moduleId)) return { ok: false, error: "Choose a module first." };
  const parsed = z.array(title).min(1).max(50, "Add up to 50 videos at a time").safeParse(titles);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const lessons = await append(moduleId, parsed.data);
  if (!lessons) return { ok: false, error: "That module no longer exists." };
  refresh();
  return { ok: true, lessons };
}

/** "Add sub module": an empty one at the end. If the last one is still empty, that one is used. */
export async function addLesson(moduleId: string): Promise<{ id: string } | { error: string }> {
  await requireAdmin();
  if (!isId(moduleId)) return { error: "Unknown module" };
  const last = await db.query.lesson.findFirst({
    where: eq(lesson.moduleId, moduleId),
    orderBy: (l, { desc }) => [desc(l.position), desc(l.createdAt)],
    with: { cover: { columns: { lessonId: true } } },
  });
  if (last && !last.title && !last.description && !last.bunnyVideoId && !last.cover) {
    // It may have been added in another tab
    refresh();
    return { id: last.id };
  }
  const added = await append(moduleId, [""]);
  if (!added) return { error: "That module no longer exists." };
  refresh();
  return { id: added[0]!.id };
}

async function append(moduleId: string, titles: string[]) {
  return db.transaction(async (tx) => {
    // Locking the module keeps two uploads at once from taking the same places
    const [mod] = await tx.select({ id: courseModule.id }).from(courseModule).where(eq(courseModule.id, moduleId)).for("update");
    if (!mod) return null;
    const [{ top }] = await tx.select({ top: max(lesson.position) }).from(lesson).where(eq(lesson.moduleId, moduleId));
    const taken = await slugsIn(tx, moduleId);
    const rows = titles.map((t, i) => {
      const s = uniqueSlug(t, taken);
      taken.push(s);
      return { moduleId, title: t, slug: s, position: (top ?? 0) + 1 + i };
    });
    const created = await tx.insert(lesson).values(rows).returning({ id: lesson.id, title: lesson.title, position: lesson.position });
    return created.sort((a, b) => a.position - b.position).map(({ id, title }) => ({ id, title }));
  });
}

/** The address follows the title until the sub module is live, as for modules */
export async function saveLesson(lessonId: string, changes: LessonChanges): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown sub module" };
  const parsed = lessonChanges.safeParse(changes);
  if (!parsed.success) return { error: firstError(parsed.error) };
  const values = parsed.data;
  if (Object.keys(values).length === 0) return {};
  try {
    await db.transaction(async (tx) => {
      const [now] = await tx.select({ moduleId: lesson.moduleId, slug: lesson.slug, title: lesson.title, published: lesson.published }).from(lesson).where(eq(lesson.id, lessonId)).for("update");
      if (!now) return; // Deleted in the meantime: nothing left to save
      if (values.title && !values.slug && !now.published && madeFrom(now.slug, now.title)) values.slug = uniqueSlug(values.title, await slugsIn(tx, now.moduleId, lessonId));
      await tx.update(lesson).set(values).where(eq(lesson.id, lessonId));
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "Another sub module here already uses that page address" };
    throw e;
  }
  refresh();
  return {};
}

/** Put a sub module at a new place, in its own module or another one (0 = first) */
export async function placeLesson(lessonId: string, moduleId: string, index: number): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId) || !isId(moduleId) || !Number.isInteger(index)) return { error: "Unknown sub module" };
  const result = await db.transaction(async (tx): Promise<Result> => {
    const [item] = await tx.select({ id: lesson.id, moduleId: lesson.moduleId, slug: lesson.slug }).from(lesson).where(eq(lesson.id, lessonId)).for("update");
    const [target] = await tx.select({ published: courseModule.published }).from(courseModule).where(eq(courseModule.id, moduleId)).for("update");
    if (!item || !target) return { error: "That sub module or module no longer exists." };
    if (item.moduleId !== moduleId) {
      const s = uniqueSlug(item.slug, await slugsIn(tx, moduleId, lessonId));
      // In a hidden module nothing counts as live before, so publishing it offers all finished ones (goesLive)
      await tx.update(lesson).set({ moduleId, slug: s, ...(!target.published && { published: false }) }).where(eq(lesson.id, lessonId));
    }
    const rows = await tx.select({ id: lesson.id }).from(lesson).where(eq(lesson.moduleId, moduleId)).orderBy(asc(lesson.position), asc(lesson.createdAt));
    for (const [i, r] of placeAt(rows, { id: lessonId }, index).entries()) await tx.update(lesson).set({ position: i + 1 }).where(eq(lesson.id, r.id));
    return {};
  });
  refresh();
  return result;
}

export async function setLessonPublished(lessonId: string, published: boolean): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown sub module" };
  const [row] = await db.select({ title: lesson.title }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  if (published && !row?.title) return { error: "Give it a title first." };
  await db.update(lesson).set({ published }).where(eq(lesson.id, lessonId));
  refresh();
  return {};
}

export async function deleteLesson(lessonId: string) {
  await requireAdmin();
  if (!isId(lessonId)) return;
  const [row] = await db.delete(lesson).where(eq(lesson.id, lessonId)).returning({ moduleId: lesson.moduleId, videoId: lesson.bunnyVideoId, nextId: lesson.nextVideoId });
  if (row) after(() => deleteVideos([row.videoId, row.nextId]));
  solved({ kinds: VIDEO_PROBLEMS, subject: lessonId });
  refresh();
  redirect(row ? `/admin/content/${row.moduleId}` : "/admin/content");
}

// ---------------- Videos ----------------

const noVideo = { bunnyVideoId: null, videoStatus: "none", encodeProgress: 0, durationSec: null, thumbnailUrl: null } as const;

export type StartUploadResult = { ok: true; ticket: UploadTicket; title: string } | { ok: false; error: string };

/**
 * Create a Bunny video for this lesson and return a short-lived signed permission for the browser to upload
 * the file straight to Bunny (TUS). The API key never leaves the server.
 * An upload that stopped half-way gets the same video back, so it can continue instead of starting over.
 * A finished video stays until the new one is ready to play (lib/videos.ts), so students always have one.
 */
export async function startUpload(lessonId: string): Promise<StartUploadResult> {
  await requireAdmin();
  if (!bunnyEnabled) return { ok: false, error: "Video uploads aren't connected yet." };
  if (!isId(lessonId)) return { ok: false, error: "Unknown sub module" };

  const [row] = await db
    .select({ title: lesson.title, videoId: lesson.bunnyVideoId, status: lesson.videoStatus, nextId: lesson.nextVideoId, nextStatus: lesson.nextVideoStatus, moduleTitle: courseModule.title })
    .from(lesson)
    .innerJoin(courseModule, eq(lesson.moduleId, courseModule.id))
    .where(eq(lesson.id, lessonId))
    .limit(1);
  if (!row) return { ok: false, error: "This sub module no longer exists." };

  const videoTitle = `${row.moduleTitle || "Untitled module"} · ${row.title || "Untitled"}`;
  const replaces = row.videoId !== null && row.status === "ready";
  const [earlier, status] = replaces ? [row.nextId, row.nextStatus] : [row.videoId, row.status];
  if (earlier && status === "uploading") return { ok: true, ticket: signUpload(earlier), title: videoTitle };

  let videoId: string;
  try {
    videoId = (await createVideo(videoTitle)).guid;
  } catch (e) {
    tellBunny(e, "POST /admin/content, starting an upload");
    return { ok: false, error: "Couldn't reach the video service. Try again in a minute." };
  }

  const kept = await db
    .update(lesson)
    .set(
      replaces
        ? { nextVideoId: videoId, nextVideoStatus: "uploading", nextEncodeProgress: 0 }
        : { bunnyVideoId: videoId, videoStatus: "uploading", encodeProgress: 0, durationSec: null, thumbnailUrl: null },
    )
    .where(eq(lesson.id, lessonId))
    .returning({ id: lesson.id });
  // Deleted while Bunny was answering: nobody would ever find this video again
  if (kept.length === 0) {
    after(() => deleteVideos([videoId]));
    return { ok: false, error: "This sub module no longer exists." };
  }
  bunnyWorks();
  solved({ kinds: VIDEO_PROBLEMS, subject: lessonId });
  // An earlier try that failed, or that was still being prepared
  after(() => deleteVideos([earlier]));
  refresh();

  return { ok: true, ticket: signUpload(videoId), title: videoTitle };
}

/** Called by the browser when the TUS upload finishes; Bunny then starts encoding. */
export async function finishUpload(lessonId: string, videoId: string) {
  await requireAdmin();
  if (!isId(lessonId)) return;
  const mine = eq(lesson.id, lessonId);
  solved({ kinds: ["upload-stopped"], subject: lessonId });
  await db.update(lesson).set({ videoStatus: "processing" }).where(and(mine, eq(lesson.bunnyVideoId, videoId), eq(lesson.videoStatus, "uploading")));
  await db.update(lesson).set({ nextVideoStatus: "processing" }).where(and(mine, eq(lesson.nextVideoId, videoId), eq(lesson.nextVideoStatus, "uploading")));
  refresh();
}

/**
 * The admin gave up on an upload, or on a new video that failed. What was sent so far is deleted. A video that was to
 * be replaced stays, and otherwise the sub module is without a video again.
 */
export async function cancelUpload(lessonId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown sub module" };
  const videoIds = await db.transaction(async (tx) => {
    const [row] = await tx.select({ videoId: lesson.bunnyVideoId, status: lesson.videoStatus, nextId: lesson.nextVideoId }).from(lesson).where(eq(lesson.id, lessonId)).for("update");
    // Without a new one, only something unfinished is taken away: the video may have got ready a moment ago
    if (!row || (!row.nextId && row.status === "ready")) return [];
    await tx.update(lesson).set(row.nextId ? noNextVideo : noVideo).where(eq(lesson.id, lessonId));
    return [row.nextId ?? row.videoId];
  });
  solved({ kinds: ["video-failed", "upload-stopped"], subject: lessonId });
  after(() => deleteVideos(videoIds));
  refresh();
  return {};
}

/** How often in a row Bunny didn't say how far a video is */
let missed = 0;
const MISSES = 3;

export type VideoState = { lessonId: string; status: VideoStatus; progress: number };

/** Ask Bunny how far these lessons' videos are (the admin pages poll this; webhooks can't reach localhost). */
export async function checkVideos(lessonIds: string[]): Promise<VideoState[]> {
  await requireAdmin();
  const ids = lessonIds.filter(isId).slice(0, 50);
  if (!bunnyEnabled || ids.length === 0) return [];
  // The newest video of each: the one that's on its way to replace another, if there is one
  const load = async () =>
    (
      await db
        .select({ lessonId: lesson.id, videoId: lesson.bunnyVideoId, status: lesson.videoStatus, progress: lesson.encodeProgress, nextId: lesson.nextVideoId, nextStatus: lesson.nextVideoStatus, nextProgress: lesson.nextEncodeProgress })
        .from(lesson)
        .where(inArray(lesson.id, ids))
    ).map((r) => (r.nextId ? { lessonId: r.lessonId, videoId: r.nextId, status: r.nextStatus, progress: r.nextProgress } : r));

  const before = await load();
  const waiting = before.filter((r) => r.videoId && (r.status === "uploading" || r.status === "processing"));
  const failed = (await Promise.allSettled(waiting.map((r) => syncFromBunny(r.videoId!)))).flatMap((r) => (r.status === "rejected" ? [r.reason as unknown] : []));
  // The page asks every few seconds, so one miss means nothing
  if (failed.length && ++missed === MISSES) tellBunny(failed[0], "POST /admin/content, checking a video");
  else if (!failed.length && waiting.length) {
    if (missed >= MISSES) bunnyWorks();
    missed = 0;
  }
  const now = await load();
  if (now.some((r) => r.status !== before.find((b) => b.lessonId === r.lessonId)?.status)) refresh();
  return now.map(({ lessonId, status, progress }) => ({ lessonId, status, progress }));
}

/** Signed address to watch a video in the editor, made when the admin presses play */
export async function videoPreview(lessonId: string): Promise<string | null> {
  await requireAdmin();
  if (!bunnyEnabled || !isId(lessonId)) return null;
  const [row] = await db.select({ videoId: lesson.bunnyVideoId, status: lesson.videoStatus }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
  return row?.videoId && row.status === "ready" ? embedUrl(row.videoId, { autoplay: true }).src : null;
}

/** Remove the lesson's video from Bunny and from the lesson, and a new one that was on its way */
export async function removeVideo(lessonId: string): Promise<Result> {
  await requireAdmin();
  if (!isId(lessonId)) return { error: "Unknown sub module" };
  const videoIds = await db.transaction(async (tx) => {
    const [row] = await tx.select({ videoId: lesson.bunnyVideoId, nextId: lesson.nextVideoId }).from(lesson).where(eq(lesson.id, lessonId)).for("update");
    await tx.update(lesson).set({ ...noVideo, ...noNextVideo }).where(eq(lesson.id, lessonId));
    return row ? [row.videoId, row.nextId] : [];
  });
  solved({ kinds: VIDEO_PROBLEMS, subject: lessonId });
  after(() => deleteVideos(videoIds));
  refresh();
  return {};
}

// ---------- Downloads (links to files hosted elsewhere) ----------

/** "drive.google.com/…" is what people type, and what some browsers copy */
const withHttps = (link: string) => (/^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`);
const NO_LINK = "That's not a complete link. Copy it again: it starts with https://";
const resourceSchema = z.object({
  title: z.string().trim().min(2, "Name is too short").max(120, "Name is too long"),
  url: z.string().trim().min(1, "Paste the link").max(2000, "Link is too long").transform(withHttps).pipe(z.url({ protocol: /^https$/, hostname: z.regexes.domain, error: NO_LINK })),
});

/** Add a download to a sub module, or change the one with this id */
export async function saveResource(lessonId: string, resourceId: string | null, _state: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isId(lessonId) || (resourceId !== null && !isId(resourceId))) return { error: "Unknown sub module" };
  const parsed = resourceSchema.safeParse({ title: formData.get("title"), url: formData.get("url") });
  if (!parsed.success) return { error: firstError(parsed.error) };
  if (resourceId) {
    await db.update(lessonResource).set(parsed.data).where(and(eq(lessonResource.id, resourceId), eq(lessonResource.lessonId, lessonId)));
  } else {
    const [exists] = await db.select({ id: lesson.id }).from(lesson).where(eq(lesson.id, lessonId)).limit(1);
    if (!exists) return { error: "That sub module no longer exists." };
    await db.insert(lessonResource).values({ lessonId, ...parsed.data });
  }
  refresh();
  return { saved: true };
}

export async function deleteResource(resourceId: string) {
  await requireAdmin();
  if (!isId(resourceId)) return;
  await db.delete(lessonResource).where(eq(lessonResource.id, resourceId));
  refresh();
}
