"use client";

import { needOf, needs, type LessonState, type Need } from "@/lib/lesson-state";
import { isSending, useUploads } from "@/lib/uploads";

type Sub = LessonState & { id: string };

const words: Record<Need, { one: (title: string) => string; many: (n: number) => string }> = {
  failed: { one: (t) => `Video failed: ${t}`, many: (n) => `${n} videos failed` },
  stuck: { one: (t) => `Upload not finished: ${t}`, many: (n) => `${n} uploads aren't finished` },
  empty: { one: (t) => `Live without a video: ${t}`, many: (n) => `${n} are live without a video` },
  ready: { one: (t) => `Finished, but still hidden: ${t}`, many: (n) => `${n} finished videos are still hidden` },
};

/**
 * What a module's sub modules need from the admin, most urgent first, in words. The same on the module's card and
 * above its list. An upload that's running in this tab isn't a problem, although the server only knows it as unfinished.
 */
export function useNeeds<T extends Sub>(lessons: T[], moduleLive: boolean) {
  const running = useRunning();
  return needs.flatMap((need) => {
    const found = lessons.filter((l) => !running(l.id) && needOf(l, moduleLive) === need);
    const [first] = found;
    if (!first) return [];
    return [{ need, first, lessons: found, text: found.length === 1 ? words[need].one(first.title ? `“${first.title}”` : "one without a title") : words[need].many(found.length) }];
  });
}

/** Is this sub module's video being sent, or handed over, by this tab right now? */
export function useRunning() {
  const uploads = useUploads();
  return (lessonId: string) => uploads.some((u) => u.lessonId === lessonId && (isSending(u) || u.phase === "processing"));
}
