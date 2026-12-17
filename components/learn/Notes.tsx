"use client";

import { useActionState, useEffect, useState } from "react";
import { formatClock } from "@/lib/course-meta";
import { playerBus } from "@/lib/player-bus";
import { Notice } from "@/components/auth/fields";
import { Button } from "@/components/admin/controls";
import { inputClass } from "@/components/ui/styles";
import type { NoteState } from "@/app/(app)/learn/actions";

/** Current video time, updated every second (null when there's no player on the page) */
function usePlayerTime() {
  const [time, setTime] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setTime(playerBus.time());
    tick();
    const id = setInterval(tick, 1000);
    const off = playerBus.subscribe(tick);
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
      {state?.error && <Notice>{state.error}</Notice>}
      <label htmlFor="note-body" className="sr-only">
        New note
      </label>
      <textarea
        id="note-body"
        name="body"
        rows={3}
        maxLength={2000}
        required
        placeholder="Write a note. It's saved at the current moment in the video."
        className={`${inputClass} resize-y leading-relaxed`}
        onKeyDown={(e) => {
          // ⌘/Ctrl + Enter saves
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted">⌘ + Enter to save</span>
        <Button type="submit" size="sm" pending={pending}>
          {time !== null ? `Save note at ${formatClock(time)}` : "Save note"}
        </Button>
      </div>
    </form>
  );
}

/** A note's timestamp: jumps the video to that moment */
export function NoteTime({ sec }: { sec: number }) {
  return (
    <button
      type="button"
      onClick={() => playerBus.seek(sec)}
      title="Play from here"
      className="shrink-0 rounded border border-line-strong px-1.5 py-px font-mono text-xs tabular-nums text-accent-soft transition-colors hover:border-accent-soft"
    >
      {formatClock(sec)}
    </button>
  );
}
