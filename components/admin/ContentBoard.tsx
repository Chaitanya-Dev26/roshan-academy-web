"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { placeLesson, placeModule, publishReady, setLessonPublished, setModulePublished } from "@/app/(admin)/admin/content/actions";
import { formatDuration, tierLabels, type Tier, type VideoStatus } from "@/lib/course-meta";
import { placeAt } from "@/lib/content-order";
import { useUploads, watchVideos } from "@/lib/uploads";
import { Spinner, Switch } from "@/components/kit/controls";
import { GripIcon, Icon } from "@/components/kit/icons";
import { ConfirmModal } from "@/components/kit/Modal";
import { button } from "@/components/kit/styles";
import { Notice, Status, Tag } from "@/components/kit/ui";
import { AddLessonButton } from "./ModuleDialogs";
import UploadButton from "./UploadButton";

export type BoardLesson = { id: string; title: string; durationSec: number | null; status: VideoStatus; published: boolean; isFreePreview: boolean; thumbnailUrl: string | null };
export type BoardModule = { id: string; title: string; minTier: Tier; published: boolean; lessons: BoardLesson[] };

type Drag = { kind: "module" | "lesson"; id: string; title: string };
type Spot = { moduleId: string; index: number };

// Which modules are folded open, remembered while moving between admin pages
let remembered: Set<string> | null = null;

/** Place in `rows` for a pointer at height `y`: how many rows have their middle above it */
const indexAt = (rows: Element[], y: number) => rows.filter((r) => r.getBoundingClientRect().top + r.getBoundingClientRect().height / 2 < y).length;

/**
 * The whole course on one page: every module with its lessons, in the order students see them.
 * Drag by the dots (mouse or touch), or focus the dots and use the up and down arrow keys.
 * Shows changes straight away and saves them in the background; if saving fails, the saved order comes back.
 */
export default function ContentBoard({ modules, uploadsEnabled, single = false }: { modules: BoardModule[]; uploadsEnabled: boolean; /** One module on its own page: always open, no module controls */ single?: boolean }) {
  const [data, setData] = useState(modules);
  const [seen, setSeen] = useState(modules);
  if (seen !== modules) {
    // Newer data from the server: adjust during render
    setSeen(modules);
    setData(modules);
  }

  const [open, setOpen] = useState(() => remembered ?? new Set(modules.length <= 3 ? modules.map((m) => m.id) : modules.slice(0, 1).map((m) => m.id)));
  const [drag, setDrag] = useState<Drag | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<BoardLesson | null>(null);
  const [, start] = useTransition();
  const root = useRef<HTMLOListElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | null>(null);
  const uploads = useUploads();

  // Videos still being encoded (or whose tab was closed right at the end): ask how they're doing
  const pending = modules.flatMap((m) => m.lessons.filter((l) => l.status === "processing" || l.status === "uploading").map((l) => l.id)).join();
  useEffect(() => {
    if (pending && uploadsEnabled) watchVideos(pending.split(","));
  }, [pending, uploadsEnabled]);

  // Moving a row takes the keyboard focus off its handle: put it back
  useEffect(() => {
    if (!refocus.current) return;
    root.current?.querySelector<HTMLElement>(`[data-grip="${refocus.current}"]`)?.focus();
    refocus.current = null;
  }, [data]);

  function toggle(id: string) {
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(id)) next.add(id);
      remembered = next;
      return next;
    });
  }

  /** Show the change now, save it, and go back to what's saved if that fails */
  function save(next: BoardModule[], action: () => Promise<{ error?: string }>) {
    const before = data;
    setError("");
    setData(next);
    start(async () => {
      const result = await action().catch(() => ({ error: "Couldn't save. Check your connection and try again." }));
      if (result.error) {
        setData(before);
        setError(result.error);
      }
    });
  }

  function moveModule(id: string, index: number) {
    const m = data.find((x) => x.id === id);
    if (!m) return;
    const next = placeAt(data, m, index);
    if (next.every((x, i) => x.id === data[i]!.id)) return;
    setMessage(`${m.title} is now module ${next.indexOf(m) + 1} of ${next.length}.`);
    save(next, () => placeModule(id, index));
  }

  function moveLesson(id: string, to: Spot) {
    const from = data.find((m) => m.lessons.some((l) => l.id === id));
    const item = from?.lessons.find((l) => l.id === id);
    if (!from || !item) return;
    const next = data.map((m) => (m.id === to.moduleId ? { ...m, lessons: placeAt(m.lessons, item, to.index) } : m.id === from.id ? { ...m, lessons: m.lessons.filter((l) => l.id !== id) } : m));
    const target = next.find((m) => m.id === to.moduleId)!;
    if (from.id === target.id && target.lessons.every((l, i) => l.id === from.lessons[i]!.id)) return;
    setMessage(`${item.title} is now lesson ${target.lessons.indexOf(item) + 1} of ${target.lessons.length} in ${target.title}.`);
    save(next, () => placeLesson(id, to.moduleId, to.index));
  }

  /** Where the dragged thing would land for a pointer at this height */
  function spotAt(d: Drag, y: number): Spot | null {
    const sections = [...(root.current?.querySelectorAll<HTMLElement>("[data-module]") ?? [])];
    if (d.kind === "module") {
      const heads = sections.filter((s) => s.dataset.module !== d.id).map((s) => s.querySelector("[data-head]")!);
      return { moduleId: "", index: indexAt(heads, y) };
    }
    // The module under the pointer, or the nearest one above it
    const section = sections.filter((s) => s.getBoundingClientRect().top <= y).at(-1) ?? sections[0];
    if (!section) return null;
    const rows = [...section.querySelectorAll<HTMLElement>("[data-lesson]")].filter((r) => r.dataset.lesson !== d.id);
    const total = (data.find((m) => m.id === section.dataset.module)?.lessons ?? []).filter((l) => l.id !== d.id).length;
    // Dropping on a folded module adds to its end
    return { moduleId: section.dataset.module!, index: rows.length ? indexAt(rows, y) : total };
  }

  function grab(e: React.PointerEvent, d: Drag) {
    if (e.button !== 0) return;
    const startY = e.clientY;
    let at: Spot | null = null;
    let moving = false;
    let y = startY;
    let frame = 0;

    const place = () => {
      const next = spotAt(d, y);
      if (next?.moduleId !== at?.moduleId || next?.index !== at?.index) setSpot((at = next));
    };
    // Near the top or bottom edge, scroll the page along
    const scroll = () => {
      const speed = y < 110 ? (y - 110) / 6 : y > innerHeight - 110 ? (y - innerHeight + 110) / 6 : 0;
      if (speed) {
        window.scrollBy(0, speed);
        place();
      }
      frame = requestAnimationFrame(scroll);
    };
    const onMove = (ev: PointerEvent) => {
      y = ev.clientY;
      if (!moving) {
        if (Math.abs(y - startY) < 5) return;
        moving = true;
        setDrag(d);
        frame = requestAnimationFrame(scroll);
      }
      if (ghost.current) ghost.current.style.transform = `translate(${ev.clientX + 14}px, ${y - 18}px)`;
      place();
    };
    const end = (drop: boolean) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      cancelAnimationFrame(frame);
      setDrag(null);
      setSpot(null);
      if (drop && moving && at) {
        if (d.kind === "module") moveModule(d.id, at.index);
        else moveLesson(d.id, at);
      }
    };
    const onUp = () => end(true);
    const onCancel = () => end(false);
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && end(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
  }

  function gripKeys(e: React.KeyboardEvent, go: (by: number) => void, id: string) {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    refocus.current = id;
    go(e.key === "ArrowUp" ? -1 : 1);
  }

  const setPublished = (l: BoardLesson, published: boolean) =>
    save(
      data.map((m) => ({ ...m, lessons: m.lessons.map((x) => (x.id === l.id ? { ...x, published } : x)) })),
      () => setLessonPublished(l.id, published),
    );

  const names = data.map((m) => ({ id: m.id, title: m.title }));
  const line = <span className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-fg" aria-hidden />;

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {message}
      </p>
      {error && (
        <div className="mb-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      <ol ref={root} className={`space-y-3 ${drag ? "cursor-grabbing select-none" : ""}`}>
        {data.map((m, mi) => {
          const unfolded = single || open.has(m.id);
          const others = data.filter((x) => x.id !== drag?.id);
          const drop = drag?.kind === "module" && spot;
          const length = m.lessons.reduce((s, l) => s + (l.durationSec ?? 0), 0);
          const live = m.lessons.filter((l) => l.published).length;
          const readyDrafts = m.lessons.filter((l) => !l.published && l.status === "ready").length;
          const rest = m.lessons.filter((l) => l.id !== drag?.id);
          const here = drag?.kind === "lesson" && spot?.moduleId === m.id ? spot.index : null;
          return (
            <li key={m.id} data-module={m.id} className={`relative ${drag?.id === m.id ? "opacity-40" : ""}`}>
              {drop && drag.id !== m.id && others[spot.index]?.id === m.id && <span className="absolute inset-x-0 -top-[7px]">{line}</span>}
              {drop && drag.id !== m.id && spot.index === others.length && others.at(-1)?.id === m.id && <span className="absolute inset-x-0 -bottom-[5px]">{line}</span>}
              <section aria-label={m.title} className={`overflow-hidden rounded-xl border bg-surface ${here !== null && !unfolded ? "border-fg" : "border-line"}`}>
                {!single && (
                  <div data-head className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pl-2 pr-3 sm:flex-nowrap sm:pr-4">
                    <Grip id={m.id} label={`Move module ${m.title}`} onPointerDown={(e) => grab(e, { kind: "module", id: m.id, title: m.title })} onKeyDown={(e) => gripKeys(e, (by) => moveModule(m.id, mi + by), m.id)} />
                    <button type="button" onClick={() => toggle(m.id)} aria-expanded={unfolded} className="group flex min-w-0 flex-1 items-center gap-3 rounded text-left">
                      <span className="w-5 shrink-0 text-[15px] text-muted">{mi + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">{m.title}</span>
                        <span className="mt-0.5 block text-[13px] text-muted">
                          {m.lessons.length ? `${m.lessons.length} ${m.lessons.length === 1 ? "lesson" : "lessons"}, ${live} live` : "No lessons yet"}
                          {length > 0 && ` · ${formatDuration(length)}`} · {tierLabels[m.minTier]} plan
                        </span>
                      </span>
                      <Icon name="down" className={`text-fg/50 transition-transform group-hover:text-fg ${unfolded ? "rotate-180" : ""}`} stroke={1.6} />
                    </button>
                    <span className="flex items-center gap-1 max-sm:w-full max-sm:justify-between max-sm:pl-10">
                      <PublishSwitch
                        title={m.title}
                        on={m.published}
                        onChange={(published) =>
                          save(
                            data.map((x) => (x.id === m.id ? { ...x, published } : x)),
                            () => setModulePublished(m.id, published),
                          )
                        }
                      />
                      <Link href={`/admin/content/${m.id}`} className={button("quiet", "sm")}>
                        <Icon name="settings" /> Edit<span className="sr-only"> {m.title}</span>
                      </Link>
                    </span>
                  </div>
                )}

                {unfolded && (
                  <div className={single ? "" : "border-t border-line"}>
                    {!m.published && live > 0 && !single && <p className="border-b border-line bg-surface-2 px-5 py-2.5 text-[13px]">This module is a draft, so students can&apos;t see its lessons yet.</p>}
                    <ol className="divide-y divide-line">
                      {m.lessons.map((l, li) => {
                        const upload = uploads.find((u) => u.lessonId === l.id);
                        const at = rest.indexOf(l);
                        return (
                          <li key={l.id} data-lesson={l.id} className={`relative flex items-center gap-2 py-2.5 pl-2 pr-3 transition-colors hover:bg-surface-2/60 sm:gap-3 sm:pr-4 ${drag?.id === l.id ? "opacity-40" : ""}`}>
                            {here !== null && at === here && <span className="absolute inset-x-0 -top-px">{line}</span>}
                            {here !== null && here === rest.length && at === rest.length - 1 && <span className="absolute inset-x-0 bottom-px">{line}</span>}
                            <Grip
                              id={l.id}
                              label={`Move lesson ${l.title}`}
                              onPointerDown={(e) => grab(e, { kind: "lesson", id: l.id, title: l.title })}
                              onKeyDown={(e) => gripKeys(e, (by) => li + by >= 0 && moveLesson(l.id, { moduleId: m.id, index: li + by }), l.id)}
                            />
                            <Link href={`/admin/content/${m.id}/${l.id}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded">
                              <Thumb src={l.thumbnailUrl} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-medium underline-offset-4 group-hover:underline">
                                  <span className="mr-1.5 font-normal text-muted">
                                    {single ? li + 1 : `${mi + 1}.${li + 1}`}
                                  </span>
                                  {l.title}
                                </span>
                                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                                  <VideoState status={l.status} length={l.durationSec} published={l.published} upload={upload?.phase === "uploading" ? upload.pct : undefined} />
                                  {l.isFreePreview && <Tag>Free preview</Tag>}
                                </span>
                              </span>
                            </Link>
                            <PublishSwitch title={l.title} on={l.published} onChange={(on) => (on && l.status !== "ready" ? setAsking(l) : setPublished(l, on))} />
                          </li>
                        );
                      })}
                    </ol>
                    {m.lessons.length === 0 && <p className={`px-5 py-8 text-center text-[14px] text-muted ${here !== null ? "bg-surface-2" : ""}`}>No lessons yet. Upload videos to add the first ones.</p>}
                    <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
                      <UploadButton modules={names} moduleId={m.id} enabled={uploadsEnabled} variant="secondary" size="sm" label="Upload videos" />
                      <AddLessonButton moduleId={m.id} moduleTitle={m.title} />
                      {readyDrafts > 1 && (
                        <button
                          type="button"
                          className={`${button("quiet", "sm")} sm:ml-auto`}
                          onClick={() =>
                            save(
                              data.map((x) => (x.id === m.id ? { ...x, lessons: x.lessons.map((l) => (l.status === "ready" ? { ...l, published: true } : l)) } : x)),
                              () => publishReady(m.id),
                            )
                          }
                        >
                          <Icon name="check" /> Publish {readyDrafts} ready lessons
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </li>
          );
        })}
      </ol>

      {/* Follows the pointer while dragging */}
      <div ref={ghost} className={`pointer-events-none fixed left-0 top-0 z-50 max-w-72 truncate rounded-lg bg-fg px-3 py-2 text-[14px] font-medium text-white ${drag ? "" : "invisible"}`} aria-hidden>
        {drag?.title}
      </div>

      <ConfirmModal
        open={asking !== null}
        onClose={() => setAsking(null)}
        confirm={{ title: "Publish without a video?", body: `“${asking?.title ?? ""}” has no video ready yet. Students will see it with “Video coming soon”.`, label: "Publish anyway", cancel: "Keep as draft" }}
        onConfirm={() => {
          if (asking) setPublished(asking, true);
          setAsking(null);
        }}
      />
    </>
  );
}

function Grip({ id, label, ...props }: { id: string; label: string; onPointerDown: (e: React.PointerEvent) => void; onKeyDown: (e: React.KeyboardEvent) => void }) {
  return (
    <button
      type="button"
      data-grip={id}
      aria-label={`${label}. Use the up and down arrow keys, or drag.`}
      title="Drag to reorder"
      {...props}
      className="grid h-9 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-fg/35 transition-colors hover:bg-[#ededed] hover:text-fg active:cursor-grabbing"
    >
      <GripIcon />
    </button>
  );
}

/** "Live" / "Draft" with the switch that changes it */
export function PublishSwitch({ title, on, onChange }: { title: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex shrink-0 cursor-pointer items-center gap-2 px-1 text-[13px]">
      <span className={`w-9 text-right ${on ? "font-medium" : "text-muted"}`} aria-hidden>
        {on ? "Live" : "Draft"}
      </span>
      <Switch checked={on} onChange={(e) => onChange(e.target.checked)} aria-label={`Show ${title} to students`} />
    </label>
  );
}

function VideoState({ status, length, published, upload }: { status: VideoStatus; length: number | null; published: boolean; upload?: number }) {
  if (upload !== undefined)
    return (
      <span className="inline-flex items-center gap-1.5 text-fg">
        <Spinner className="size-3" /> Uploading {Math.floor(upload)}%
      </span>
    );
  switch (status) {
    case "ready":
      return <span>{formatDuration(length)}</span>;
    case "processing":
      return (
        <span className="inline-flex items-center gap-1.5 text-fg">
          <Spinner className="size-3" /> Preparing the video
        </span>
      );
    case "uploading":
      return <Status state="alert">Upload didn&apos;t finish</Status>;
    case "failed":
      return <Status state="alert">Video failed</Status>;
    default:
      return published ? <Status state="alert">Live without a video</Status> : <span>No video yet</span>;
  }
}

function Thumb({ src }: { src: string | null }) {
  return (
    <span className="relative hidden aspect-video w-[72px] shrink-0 place-items-center overflow-hidden rounded-md bg-[#ededed] text-fg/40 sm:grid">
      <Icon name="video" />
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- video thumbnail from the CDN, purely decorative
        <img src={src} alt="" loading="lazy" className="mono-img absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}
