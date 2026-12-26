"use client";

import { useState } from "react";

export type TabPanel = {
  id: string;
  label: string;
  count?: number;
  /** Only on phones (the sidebar shows it on desktop) */ phoneOnly?: boolean;
  content: React.ReactNode;
};

/** Overview · Notes · Resources (· Contents on phones) under the video */
export default function LessonTabs({
  panels,
  initial,
}: {
  panels: TabPanel[];
  initial?: string;
}) {
  const [active, setActive] = useState(initial ?? panels[0]!.id);
  return (
    <div>
      <div
        role="tablist"
        aria-label="Lesson"
        className="scroll-quiet flex overflow-x-auto sm:gap-1 border-b border-line"
      >
        {panels.map((p) => (
          <button
            key={p.id}
            id={`tab-${p.id}`}
            type="button"
            role="tab"
            aria-selected={active === p.id}
            aria-controls={`panel-${p.id}`}
            onClick={() => setActive(p.id)}
            className={`relative -mb-px inline-flex h-11 shrink-0 items-center gap-1.5 px-2 sm:gap-2 sm:px-3.5 text-[14px] font-medium transition-colors ${p.phoneOnly ? "lg:hidden" : ""} ${
              active === p.id ? "text-fg" : "text-muted hover:text-fg"
            }`}
          >
            {p.label}
            {p.count ? (
              <span
                className={`rounded-full px-1.5 text-[11px] font-semibold ${active === p.id ? "bg-accent text-white" : "bg-surface-2 text-fg/60"}`}
              >
                {p.count}
              </span>
            ) : null}
            {active === p.id && (
              <span
                className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent"
                aria-hidden
              />
            )}
          </button>
        ))}
      </div>
      {panels.map((p) => (
        <div
          key={p.id}
          id={`panel-${p.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${p.id}`}
          hidden={active !== p.id}
          className="pt-6"
        >
          {p.content}
        </div>
      ))}
    </div>
  );
}
