"use client";

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addLesson, createLessons, placeLesson } from "@/app/(admin)/admin/content/actions";
import type { EditorLesson } from "@/lib/admin";
import { saveNow, useNewest } from "@/lib/autosave";
import { byName, placeAt, titleFromFile } from "@/lib/content-order";
import { formatDuration, watchTime } from "@/lib/course-meta";
import { numbers } from "@/lib/lesson-state";
import { addUploads, uploadLine, useUpload, watchVideos, type UploadItem } from "@/lib/uploads";
import { FileButton, useDrop } from "@/components/admin/files";
import { useNeeds } from "@/components/admin/needs";
import { subModules } from "@/components/admin/plans";
import { useReorder } from "@/components/admin/useReorder";
import { Button } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import Photo from "@/components/kit/Photo";
import { card } from "@/components/kit/styles";
import { Meter, StatusMark } from "@/components/kit/ui";
import { editorPath, titleOf, useEditor } from "./context";
import { PublishFinished } from "./Publish";

/** Puts the cursor in the open page's title */
export const focusTitle = () => document.querySelector<HTMLElement>('textarea[aria-label="Title"]')?.focus();

/** Adding sub modules: an empty one to fill in, or one for every video that was chosen */
export function useAddSubModules() {
  const router = useRouter();
  const { module: m, lesson: open, say } = useEditor();
  const [adding, start] = useTransition();
  return {
    adding,
    addOne: () =>
      start(async () => {
        const result = await saveNow(() => addLesson(m.id));
        if ("error" in result) say(result.error);
        // The last one was still empty, so it's used
        else if (result.id === open?.id) focusTitle();
        else router.push(editorPath(m.id, result.id));
      }),
    addVideos: (chosen: File[]) =>
      start(async () => {
        const files = chosen.toSorted(byName);
        const result = await saveNow(() => createLessons(m.id, files.map((f) => titleFromFile(f.name))));
        if (!("ok" in result) || !result.ok) return say(result.error);
        addUploads(result.lessons.map((l, i) => ({ lessonId: l.id, moduleId: m.id, title: l.title, file: files[i]! })));
        // Just one: open it, so its details can be filled in while it uploads
        if (result.lessons.length === 1) router.push(editorPath(m.id, result.lessons[0]!.id));
      }),
  };
}

/** The module's sub modules, beside whichever page is open. Drag the dots to change the order students see. */
export default function SubModules() {
  const { module: m, lesson: open, uploadsEnabled, change, say } = useEditor();
  const { adding, addOne, addVideos } = useAddSubModules();
  const { over, drop } = useDrop("video", addVideos, say, uploadsEnabled);
  const { list, shown, dragging, grip, overlay } = useReorder(
    m.lessons,
    (l, index) =>
      change(
        (x) => ({ ...x, lessons: placeAt(x.lessons, l, index) }),
        () => placeLesson(l.id, m.id, index),
      ),
    { word: "sub module" },
  );

  // Videos still being prepared (also from another tab, or before a reload): ask how they're doing
  const pending = m.lessons.filter((l) => [l.status, l.next].some((s) => s === "processing" || s === "uploading")).map((l) => l.id).join();
  useEffect(() => {
    if (pending && uploadsEnabled) watchVideos(pending.split(","));
  }, [pending, uploadsEnabled]);

  // Keep the open one in view in a long list
  useEffect(() => {
    if (open?.id) list.current?.querySelector(`[data-item="${open.id}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open?.id, list]);

  // Once the module is live, this counts what students see
  const seen = m.published ? m.lessons.filter((l) => l.published) : m.lessons;
  const length = seen.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  const number = numbers(shown, !m.published);
  const needs = useNeeds(m.lessons, m.published);

  return (
    <section aria-labelledby="subs-h" {...drop} className={`${card} relative flex flex-col overflow-hidden text-fg xl:sticky xl:top-[136px] xl:max-h-[calc(100svh-185px)]`}>
      {overlay}
      <div className="flex shrink-0 items-baseline justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id="subs-h" className="text-[15px] font-semibold">
          Sub modules
        </h2>
        {m.lessons.length > 0 && (
          <p className="text-[13px] text-muted">
            {seen.length < m.lessons.length ? `Students see ${seen.length} of ${m.lessons.length}` : m.lessons.length}
            {length > 0 && ` · ${watchTime(length)}`}
          </p>
        )}
      </div>

      {needs.length > 0 && (
        <ul className="shrink-0 divide-y divide-line border-b border-line bg-surface-2">
          {needs.map(({ need, first, lessons, text }) => (
            <li key={need} className="flex min-h-11 items-center gap-2.5 py-1.5 pl-5 pr-3 text-[13px] leading-snug">
              <StatusMark state="alert" />
              {need === "ready" ? (
                <>
                  <span className="min-w-0 flex-1 font-medium">{text}</span>
                  <PublishFinished lessons={lessons} />
                </>
              ) : (
                <Link href={editorPath(m.id, first.id)} className="min-w-0 flex-1 rounded font-medium underline-offset-4 hover:underline">
                  {text}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}

      {m.lessons.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-[15px] font-medium">Add your first sub module</p>
          <p className="mx-auto mt-1 max-w-[280px] text-[14px] leading-relaxed text-muted">A sub module is one video with its own title, picture and description.</p>
        </div>
      ) : (
        <ol ref={list} className={`relative min-h-0 flex-1 divide-y divide-line overflow-y-auto [overflow-anchor:none] ${dragging ? "cursor-grabbing select-none" : ""}`}>
          {shown.map((l, i) => (
            <Row key={l.id} lesson={l} number={number[i]!} current={l.id === open?.id} dragged={l.id === dragging} grip={grip(l, "size-8 text-fg/40 hover:bg-[#e8e8e8] hover:text-fg")} />
          ))}
        </ol>
      )}

      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-line p-3">
        <Button size="sm" onClick={addOne} pending={adding}>
          {!adding && <Icon name="plus" />} Add sub module
        </Button>
        <FileButton kind="video" multiple size="sm" onFiles={addVideos} disabled={!uploadsEnabled || adding} title={uploadsEnabled ? "Each video becomes a sub module" : "Video uploads aren't connected yet"}>
          <Icon name="upload" /> Upload videos
        </FileButton>
      </div>
      {over && (
        <span className="on-dark pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-xl bg-fg/90 px-8 text-center text-[16px] font-semibold text-white">
          Drop your videos. Each one becomes a sub module.
        </span>
      )}
      <span className="sr-only">{subModules(m.lessons.length)}</span>
    </section>
  );
}

/** What there is to know about a sub module's video, in a few words */
function stateOf(l: EditorLesson, upload: UploadItem | undefined, live: boolean): { text: string; alert?: boolean; pct?: number } {
  if (upload && upload.phase !== "ready") {
    const alert = upload.phase === "stopped" || upload.phase === "failed";
    return { text: uploadLine(upload), alert, pct: alert ? undefined : upload.pct };
  }
  const states = [l.status, l.next];
  if (states.includes("failed")) return { text: "Video failed", alert: true };
  if (states.includes("uploading")) return { text: "Upload not finished", alert: true };
  if (states.includes("processing")) return { text: "Preparing the video" };
  const parts = [live && !l.published && "Hidden", l.status === "ready" ? formatDuration(l.durationSec) : "No video yet", l.isFreePreview && "Free preview"];
  return { text: parts.filter(Boolean).join(" · ") };
}

function Row({ lesson: l, number, current, dragged, grip }: { lesson: EditorLesson; /** As students know it, null while they don't see it */ number: number | null; current: boolean; dragged: boolean; grip: React.ReactNode }) {
  const { module: m } = useEditor();
  const title = useNewest(titleOf(l.id), l.title);
  const { text, alert, pct } = stateOf(l, useUpload(l.id), m.published);
  const picture = l.pictureSmall ?? l.still;
  return (
    <li data-item={l.id} className={`relative flex items-center gap-1 pl-1.5 pr-4 transition-colors ${current ? "bg-surface-2" : "hover:bg-surface-2/60"} ${dragged ? "bg-surface-2 opacity-50" : ""}`}>
      {current && <span className="absolute inset-y-0 left-0 w-[3px] bg-fg" aria-hidden />}
      {grip}
      <Link href={editorPath(m.id, l.id)} aria-current={current ? "page" : undefined} className="group flex min-w-0 flex-1 items-center gap-3 rounded py-2.5">
        <span className="relative grid aspect-video w-[72px] shrink-0 place-items-center overflow-hidden rounded-md bg-[#ececec] text-fg/35">
          {picture ? <Photo key={picture} src={picture} instead={<Icon name="image" />} /> : <Icon name="image" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[14px] leading-snug underline-offset-4 group-hover:underline ${current ? "font-semibold" : "font-medium"}`}>
            {number && <span className="mr-0.5 font-normal text-muted">{number} </span>}
            {title || <span className="font-normal text-muted">Untitled</span>}
          </span>
          <span className={`mt-0.5 flex items-center gap-1.5 text-[13px] ${alert ? "font-medium" : "text-muted"}`}>
            {alert && <StatusMark state="alert" />}
            <span className="truncate">{text}</span>
          </span>
          {pct !== undefined && <Meter value={pct / 100} className="mt-1.5 h-1" />}
        </span>
      </Link>
    </li>
  );
}
