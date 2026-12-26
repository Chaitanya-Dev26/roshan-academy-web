"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/course-meta";
import { playerBus } from "@/lib/player-bus";
import { Notice } from "@/components/auth/light/fields";
import type { NoteState } from "@/app/(app)/learn/actions";

const spinner = (
  <span
    className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    aria-hidden
  />
);

const variants = {
  primary:
    "h-11 gap-2 rounded-xl bg-accent px-5 text-[14px] font-medium text-white hover:bg-[#2552f5]",
  secondary:
    "h-11 gap-2 rounded-xl border border-line-strong bg-white px-5 text-[14px] font-medium text-fg hover:bg-surface-2/60",
  icon: "size-8 rounded-lg text-fg/45 hover:bg-down/[0.07] hover:text-down",
} as const;

/** A button that runs a server action (mark complete, delete a note) */
export function ActionPill({
  action,
  children,
  variant = "secondary",
  confirm,
  label,
}: {
  action: () => Promise<void>;
  children: React.ReactNode;
  variant?: keyof typeof variants;
  confirm?: string;
  label?: string;
}) {
  const [, formAction, pending] = useActionState(async () => {
    await action();
    return undefined;
  }, undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <button
        type="submit"
        disabled={pending}
        aria-label={label}
        className={`inline-flex shrink-0 items-center justify-center transition-[background-color,scale] active:scale-[0.98] disabled:opacity-70 ${variants[variant]}`}
      >
        {pending && variant !== "icon" ? spinner : null}
        {children}
      </button>
    </form>
  );
}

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

export function NoteForm({
  action,
}: {
  action: (s: NoteState, f: FormData) => Promise<NoteState>;
}) {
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
      className="rounded-2xl border border-line bg-white p-2 shadow-[0_1px_2px_rgba(16,24,40,0.04)] focus-within:border-accent/50 focus-within:shadow-[0_0_0_4px_rgba(47,91,255,0.1)]"
    >
      {state?.error && (
        <div className="p-2 pb-0">
          <Notice>{state.error}</Notice>
        </div>
      )}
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
        className="block w-full resize-none bg-transparent px-3 py-2.5 text-[15px] leading-relaxed outline-none placeholder:text-muted"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
            e.currentTarget.form?.requestSubmit();
        }}
      />
      <div className="flex items-center justify-between gap-3 border-t border-line px-2 pt-2">
        <span className="hidden text-[12px] text-muted sm:block">
          ⌘ + Enter to save
        </span>
        <button
          type="submit"
          disabled={pending}
          className="ml-auto inline-flex h-9 items-center gap-2 rounded-full bg-fg px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#232838] disabled:opacity-70"
        >
          {pending && spinner}
          {time !== null ? `Save at ${formatClock(time)}` : "Save note"}
        </button>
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
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent/[0.08] px-2.5 py-1 text-[12px] font-semibold text-accent transition-colors hover:bg-accent hover:text-white"
    >
      <svg viewBox="0 0 20 20" className="size-2.5" aria-hidden>
        <path
          d="M6.5 4.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L7.7 3.9a.8.8 0 0 0-1.2.7Z"
          fill="currentColor"
        />
      </svg>
      {formatClock(sec)}
    </button>
  );
}

/** Scrolls a list so the current lesson (marked data-current) sits in view, without moving the page */
export function ScrollToCurrent({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const cur = el?.querySelector<HTMLElement>("[data-current]");
    if (el && cur)
      el.scrollTop = cur.offsetTop - el.clientHeight / 2 + cur.clientHeight / 2;
  }, []);
  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}
