"use client";

import { useState } from "react";
import { ScrollToCurrent } from "./LessonControls";

// Remembered while moving between lessons, so a closed list stays closed
let keepOpen = true;

/**
 * The player page under its top bar: video edge to edge with the lesson below it, and the course content as a
 * full-height panel on the right that can be closed for a bigger video. Phones get the content as a tab instead.
 */
export default function PlayerFrame({ video, contents, children }: { video: React.ReactNode; contents: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(keepOpen);
  const toggle = (next: boolean) => {
    keepOpen = next;
    setOpen(next);
  };
  return (
    <div className="lg:flex lg:items-start">
      <div className="min-w-0 flex-1">
        <div className="relative bg-[#0b1230]">
          {/* Never taller than the window, so the title below stays in view */}
          <div className="mx-auto lg:max-w-[calc((100svh-11rem)*16/9)]">{video}</div>
          {!open && (
            <button
              type="button"
              onClick={() => toggle(true)}
              className="absolute right-0 top-5 hidden h-11 items-center gap-2 rounded-l-xl border border-r-0 border-line bg-white px-4 text-[14px] font-medium transition-colors hover:bg-surface-2 lg:inline-flex"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-4" aria-hidden>
                <path d="M10 3.5 5.5 8l4.5 4.5" />
              </svg>
              Course content
            </button>
          )}
        </div>
        {children}
      </div>
      {open && (
        <aside aria-label="Course content" className="sticky top-16 hidden h-[calc(100svh-4rem)] w-[340px] shrink-0 flex-col border-l border-line bg-white lg:flex xl:w-[380px]">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-5 pr-3">
            <h2 className="text-[15px] font-semibold">Course content</h2>
            <button
              type="button"
              onClick={() => toggle(false)}
              aria-label="Close course content"
              className="grid size-9 place-items-center rounded-lg text-fg/60 transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="size-4" aria-hidden>
                <path d="m4 4 8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <ScrollToCurrent className="relative min-h-0 flex-1 overflow-y-auto">{contents}</ScrollToCurrent>
        </aside>
      )}
    </div>
  );
}
