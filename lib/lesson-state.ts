import type { VideoStatus } from "./course-meta";

/**
 * Rules about a module's sub modules ("lessons" in the code). Pure, so the server, the Overview, the module cards and
 * the editor all count the same way.
 */

export type LessonState = {
  title: string;
  published: boolean;
  status: VideoStatus;
  /** A new video on its way to replace the current one, "none" when there isn't any */
  next: VideoStatus;
};

/**
 * What goes live when a hidden module is published: the sub modules that were live before, so one that was hidden on
 * purpose stays hidden. If none was yet, all with a finished video. The admin can change it before publishing.
 */
export function goesLive<T extends Pick<LessonState, "title" | "published" | "status">>(lessons: T[]): T[] {
  const named = lessons.filter((l) => l.title);
  const before = named.filter((l) => l.published);
  return before.length > 0 ? before : named.filter((l) => l.status === "ready");
}

/** Most urgent first. "ready" is a finished video that's still hidden although its module is live. */
export const needs = ["failed", "stuck", "empty", "ready"] as const;
export type Need = (typeof needs)[number];

/** What a sub module needs from the admin, if anything */
export function needOf(l: LessonState, moduleLive: boolean): Need | null {
  if (l.status === "failed" || l.next === "failed") return "failed";
  if (l.status === "uploading" || l.next === "uploading") return "stuck";
  if (!moduleLive) return null;
  if (l.published) return l.status === "none" ? "empty" : null;
  return l.status === "ready" && l.title ? "ready" : null;
}

/**
 * The numbers students see. Hidden ones have none, or a student writing about "lesson 6.26" would send the admin to
 * another one. While everything is hidden, all are numbered.
 */
export function numbers(items: { published: boolean }[], allHidden = false): (number | null)[] {
  let n = 0;
  return items.map((x) => (allHidden || x.published ? ++n : null));
}
