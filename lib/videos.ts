import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { lesson, type VideoStatus } from "@/db/schema";
import { getVideo, mapStatus, thumbnailUrl, type BunnyVideo } from "@/lib/bunny";

/**
 * Status changes allowed when a (possibly late or out-of-order) update arrives.
 * "ready" never goes back to uploading/processing; a later "failed" can't undo "ready" either,
 * unless a new upload starts (which creates a new Bunny video id).
 */
function canMove(from: VideoStatus, to: VideoStatus) {
  if (from === to) return true;
  if (from === "ready") return false;
  if (from === "processing" && to === "uploading") return false;
  return true;
}

/**
 * Apply Bunny's view of a video to the lesson that owns it. Used by the webhook and by the admin page's
 * status polling (webhooks can't reach localhost, so polling keeps development working).
 * Returns the lesson's status after the update, or null if no lesson owns this video.
 */
export async function syncFromBunny(videoId: string, known?: BunnyVideo): Promise<VideoStatus | null> {
  const [row] = await db
    .select({ id: lesson.id, videoStatus: lesson.videoStatus })
    .from(lesson)
    .where(eq(lesson.bunnyVideoId, videoId))
    .limit(1);
  if (!row) return null;

  const video = known ?? (await getVideo(videoId));
  const next = mapStatus(video.status);
  if (!next || !canMove(row.videoStatus, next)) return row.videoStatus;

  await db
    .update(lesson)
    .set({
      videoStatus: next,
      encodeProgress: next === "ready" ? 100 : Math.max(0, Math.min(100, Math.round(video.encodeProgress ?? 0))),
      durationSec: video.length > 0 ? Math.round(video.length) : null,
      thumbnailUrl: thumbnailUrl(video),
    })
    // Only touch the row if it still points at this video (a newer upload may have replaced it)
    .where(and(eq(lesson.id, row.id), eq(lesson.bunnyVideoId, videoId)));
  return next;
}
