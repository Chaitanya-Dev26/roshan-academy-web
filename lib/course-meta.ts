// Shared by server and client code (no database imports): plan tiers, video statuses, labels, helpers.

/** Plan tiers, lowest first. A module's `minTier` is the lowest plan that can watch it. */
export const tiers = ["starter", "pro", "mentorship"] as const;
export type Tier = (typeof tiers)[number];

/**
 * Where a lesson's video is in its life:
 * none → uploading (browser is sending it to Bunny) → processing (Bunny is encoding) → ready, or failed.
 */
export const videoStatuses = ["none", "uploading", "processing", "ready", "failed"] as const;
export type VideoStatus = (typeof videoStatuses)[number];

export const tierLabels: Record<Tier, string> = {
  starter: "Starter",
  pro: "Pro",
  mentorship: "Mentorship",
};

export const videoStatusLabels: Record<VideoStatus, string> = {
  none: "No video",
  uploading: "Uploading",
  processing: "Processing",
  ready: "Ready",
  failed: "Failed",
};

/** "Price Action: Part 1" → "price-action-part-1" */
export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function formatDuration(totalSec: number | null | undefined) {
  if (!totalSec || totalSec < 1) return "—";
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.floor(totalSec % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}:${String(s).padStart(2, "0")}`;
}

/** A length of video in words: "45 min", "4h 50m" */
export function watchTime(totalSec: number) {
  const m = totalSec > 0 ? Math.max(1, Math.round(totalSec / 60)) : 0;
  return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m} min`;
}

/** A moment in a video: "0:00", "3:42", "1:02:05" */
export function formatClock(totalSec: number) {
  const t = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** "16 Dec 2026", in India time */
export const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * Show the student's email faintly over the video, so screen recordings can be traced back to an account.
 * Set to false to turn it off. Note: it can't show in full-screen mode, because the player goes full screen
 * inside Bunny's own frame.
 */
export const WATERMARK_VIDEOS = true;
