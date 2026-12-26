"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/course-meta";
import { playerBus } from "@/lib/player-bus";
import type { NoteState } from "@/app/(app)/learn/actions";
import { Button } from "@/components/kit/controls";
import { PlayIcon } from "@/components/kit/icons";
import { field } from "@/components/kit/styles";
import { Notice } from "@/components/kit/ui";

/** Current video time, updated every second (null when there's no player on the page) */
function usePlayerTime() {
  const [time, setTime] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setTime(playerBus.time());
    const id = setInterval(tick, 1000);
    const off = playerBus.subscribe(tick);
    queueMicrotask(tick);
    return () => {
      clearInterval(id);
      off();
    };
  }, []);
  return time;
}

export function NoteForm({ action }: { action: (s: NoteState, f: FormData) => Promise<NoteState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const time = usePlayerTime();
  return (
    <form
      // key: empty the box after each saved note
      key={state?.saved ?? "new"}
      action={(fd) => {
        const t = playerBus.time();
        fd.set("positionSec", t === null ? "" : String(t));
        formAction(fd);
      }}
      className="space-y-3"
    >
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <label htmlFor="note-body" className="sr-only">
        New note
      </label>
      <textarea
        id="note-body"
        name="body"
        rows={3}
        maxLength={2000}
        required
        placeholder="Write a note. It's saved at this moment in the video."
        className={`${field} resize-y py-2.5 text-[15px] leading-relaxed`}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="hidden text-[13px] text-muted sm:block">⌘ + Enter saves too</span>
        <Button type="submit" variant="primary" size="sm" pending={pending} className="ml-auto">
          {time !== null ? `Save at ${formatClock(time)}` : "Save note"}
        </Button>
      </div>
    </form>
  );
}

/** A note's timestamp: plays the video from that moment */
export function NoteTime({ sec }: { sec: number }) {
  return (
    <button
      type="button"
      onClick={() => playerBus.seek(sec)}
      title="Play from here"
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line-strong px-2 py-0.5 text-[13px] font-medium transition-colors hover:border-fg hover:bg-fg hover:text-white"
    >
      <PlayIcon className="size-2.5" />
      {formatClock(sec)}
    </button>
  );
}

/** Scrolls a list so the current lesson (marked data-current) sits in view, without moving the page */
export function ScrollToCurrent({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const cur = el?.querySelector<HTMLElement>("[data-current]");
    if (el && cur) el.scrollTop = cur.offsetTop - el.clientHeight / 2 + cur.clientHeight / 2;
  }, []);
  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}
