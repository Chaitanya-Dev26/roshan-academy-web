import type { VideoStatus } from "./course-meta";

/**
 * The `status` number on a video from Bunny's API (VideoModelStatus) → our status.
 * https://bunny.net/docs/api-reference/stream/manage-videos/get-video.md
 *
 * Careful: webhooks use a different list of numbers (there, 3 means finished; here, 3 means still transcoding).
 * We only ever read the API's number: the webhook tells us to look, then we fetch the video.
 */
export function fromBunnyStatus(code: number): VideoStatus | null {
  switch (code) {
    case 0: // Created: no file has arrived yet
      return "uploading";
    case 1: // Uploaded
    case 2: // Processing
    case 3: // Transcoding
    case 7: // JitSegmenting
      return "processing";
    case 4: // Finished
    case 8: // JitPlaylistsCreated: playable while the rest is encoded
      return "ready";
    case 5: // Error
    case 6: // UploadFailed
      return "failed";
    default:
      return null;
  }
}

/**
 * Status changes allowed when a (possibly late or out-of-order) update arrives.
 * "ready" never goes back, unless a new upload starts (which creates a new Bunny video id).
 */
export function canMove(from: VideoStatus, to: VideoStatus) {
  if (from === to) return true;
  if (from === "ready") return false;
  if (from === "processing" && to === "uploading") return false;
  return true;
}
