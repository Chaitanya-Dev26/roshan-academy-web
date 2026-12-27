import "server-only";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { lesson, lessonCover, type VideoStatus } from "@/db/schema";
import { bunnyEnabled } from "@/lib/env";
import { deleteVideo, getVideo, setVideoPicture, thumbnailUrl, type BunnyVideo } from "@/lib/bunny";
import { note } from "@/lib/problem-mail";
import { solved, tell } from "@/lib/problems";
import type { ProblemKind } from "@/lib/problem-texts";
import { canMove, fromBunnyStatus } from "@/lib/video-status";

/** Over as soon as the lesson has another video, or none. Their subject is the lesson. */
export const VIDEO_PROBLEMS: ProblemKind[] = ["video-failed", "video-missing", "upload-stopped"];

/** The lesson has no new video on its way */
export const noNextVideo = { nextVideoId: null, nextVideoStatus: "none", nextEncodeProgress: 0 } as const;

/**
 * Apply Bunny's view of a video to the lesson that owns it. Used by the webhook and by the admin page's
 * status polling (webhooks can't reach localhost, so polling keeps development working).
 * A video that replaces another one waits beside it and takes its place here, once it's ready to play.
 * Returns the video's status after the update, or null if no lesson owns this video.
 */
export async function syncFromBunny(videoId: string, known?: BunnyVideo): Promise<VideoStatus | null> {
  const [row] = await db
    .select({ id: lesson.id, title: lesson.title, currentId: lesson.bunnyVideoId, status: lesson.videoStatus, nextId: lesson.nextVideoId, nextStatus: lesson.nextVideoStatus })
    .from(lesson)
    .where(or(eq(lesson.bunnyVideoId, videoId), eq(lesson.nextVideoId, videoId)))
    .limit(1);
  if (!row) return null;

  const replaces = row.nextId === videoId;
  const now = replaces ? row.nextStatus : row.status;
  const video = known ?? (await getVideo(videoId));
  const status = fromBunnyStatus(video.status);
  if (!status || !canMove(now, status)) return now;

  const progress = status === "ready" ? 100 : Math.max(0, Math.min(100, Math.round(video.encodeProgress ?? 0)));
  const facts = { videoStatus: status, encodeProgress: progress, durationSec: video.length > 0 ? Math.round(video.length) : null, thumbnailUrl: thumbnailUrl(video) };
  // Every update only touches the row if it still points at this video: a newer upload may have come in between
  if (!replaces) {
    await db.update(lesson).set(facts).where(and(eq(lesson.id, row.id), eq(lesson.bunnyVideoId, videoId)));
  } else if (status !== "ready") {
    await db.update(lesson).set({ nextVideoStatus: status, nextEncodeProgress: progress }).where(and(eq(lesson.id, row.id), eq(lesson.nextVideoId, videoId)));
  } else {
    const swapped = await db
      .update(lesson)
      .set({ bunnyVideoId: videoId, ...facts, ...noNextVideo })
      .where(and(eq(lesson.id, row.id), eq(lesson.nextVideoId, videoId)))
      .returning({ id: lesson.id });
    if (swapped.length > 0 && row.currentId) await deleteVideos([row.currentId]);
  }
  if (status === "failed" && now !== "failed") tell("video-failed", { subject: row.id, ref: videoId, details: { what: row.title }, technical: `Bunny says status ${video.status} for video ${videoId}` });
  if (status === "ready" && now !== "ready") {
    solved({ kinds: VIDEO_PROBLEMS, subject: row.id });
    await showPicture(row.id);
  }
  return status;
}

/** Remove videos from Bunny. A problem is only noted for the developer: nobody can see them any more. */
export async function deleteVideos(videoIds: (string | null)[]) {
  // The demo database (scripts/demo.sh) shares one real video between all its lessons: never delete it
  if (!bunnyEnabled || process.env.DEMO_DB === "1") return;
  for (const v of videoIds) if (v) await deleteVideo(v).catch((e) => note(e, "bunny delete"));
}

/**
 * Show the lesson's own picture in the player before the video starts. With `reset`, for a picture that was just
 * removed, the player goes back to a frame from the video. A problem here is only noted: the video itself is fine.
 */
export async function showPicture(lessonId: string, reset = false) {
  // The demo database (scripts/demo.sh) shares one real video between all its lessons: leave that one alone
  if (!bunnyEnabled || process.env.DEMO_DB === "1") return;
  const read = async () => {
    const [row] = await db
      .select({ videoId: lesson.bunnyVideoId, status: lesson.videoStatus, picture: lessonCover.data, savedAt: lessonCover.updatedAt })
      .from(lesson)
      .leftJoin(lessonCover, eq(lessonCover.lessonId, lesson.id))
      .where(eq(lesson.id, lessonId))
      .limit(1);
    return row;
  };
  let row = await read();
  if (!row?.picture && !reset) return;
  // Sending takes a second. If the picture was changed or removed meanwhile, send again, so the newest one stays.
  for (let turn = 0; turn < 4 && row?.videoId && row.status === "ready"; turn++) {
    await setVideoPicture(row.videoId, row.picture).catch((e) => note(e, "bunny picture"));
    const now = await read();
    if (now?.videoId === row.videoId && now?.savedAt?.getTime() === row.savedAt?.getTime()) return;
    row = now;
  }
}
