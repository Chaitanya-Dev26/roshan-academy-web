"use client";

import { useRef, useState } from "react";

export type TabPanel = { id: string; label: string; count?: number; /** Only on phones (the side panel shows it on wide screens) */ phoneOnly?: boolean; content: React.ReactNode };

/** Overview, Notes, Downloads (and Contents on phones) under the video */
export default function LessonTabs({ panels }: { panels: TabPanel[] }) {
  const [active, setActive] = useState(panels[0]!.id);
  const list = useRef<HTMLDivElement>(null);

  // Arrow keys move between tabs, as screen-reader and keyboard users expect
  function onKeyDown(e: React.KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const tabs = [...list.current!.querySelectorAll<HTMLButtonElement>("[role=tab]")].filter((t) => t.offsetParent);
    const next = tabs[(tabs.findIndex((t) => t.dataset.tab === active) + step + tabs.length) % tabs.length];
    if (!next) return;
    setActive(next.dataset.tab!);
    next.focus();
  }

  return (
    <div>
      <div ref={list} role="tablist" aria-label="Lesson" onKeyDown={onKeyDown} className="scroll-quiet flex gap-5 overflow-x-auto border-b border-line sm:gap-7">
        {panels.map((p) => (
          <button
            key={p.id}
            id={`tab-${p.id}`}
            data-tab={p.id}
            type="button"
            role="tab"
            aria-selected={active === p.id}
            aria-controls={`panel-${p.id}`}
            tabIndex={active === p.id ? 0 : -1}
            onClick={() => setActive(p.id)}
            className={`relative -mb-px inline-flex h-11 shrink-0 items-center gap-1.5 text-[14px] transition-colors ${p.phoneOnly ? "lg:hidden" : ""} ${active === p.id ? "font-semibold text-fg" : "font-medium text-muted hover:text-fg"}`}
          >
            {p.label}
            {p.count ? <span className="font-normal text-muted">{p.count}</span> : null}
            {active === p.id && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-fg" aria-hidden />}
          </button>
        ))}
      </div>
      {panels.map((p) => (
        <div key={p.id} id={`panel-${p.id}`} role="tabpanel" aria-labelledby={`tab-${p.id}`} hidden={active !== p.id} className="pt-6">
          {p.content}
        </div>
      ))}
    </div>
  );
}
