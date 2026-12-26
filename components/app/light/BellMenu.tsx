"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Avatar, { mentorPhoto } from "@/components/landing-v2/Avatar";

type Item = { id: string; title: string; body: string; at: string };

// When the student last opened the bell, kept per device so no database change is needed
const KEY = "announcements-seen";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const readSeen = () => localStorage.getItem(KEY) ?? "";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

export default function BellMenu({ items, from, role }: { items: Item[]; from: string; role: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  // "" on the server and before hydration: no dot until we know
  const seen = useSyncExternalStore(subscribe, readSeen, () => null);
  const unread = seen === null ? 0 : items.filter((a) => a.at > seen).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    setOpen((o) => !o);
    if (!open && items[0]) {
      localStorage.setItem(KEY, items[0].at);
      listeners.forEach((fn) => fn());
    }
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Announcements, ${unread} new` : "Announcements"}
        className="relative grid size-10 place-items-center rounded-full border border-line bg-white text-fg/70 transition-colors hover:border-line-strong hover:text-fg"
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]" aria-hidden>
          <path d="M5 8a5 5 0 0 1 10 0c0 4 1.5 5.5 1.5 5.5h-13S5 12 5 8ZM8.3 16.5a1.8 1.8 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-down ring-2 ring-white" aria-hidden />}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Announcements"
          className="fixed inset-x-3 top-16 z-50 overflow-hidden lg:absolute lg:inset-x-auto lg:right-0 lg:top-full lg:mt-2 lg:w-[360px] rounded-2xl border border-line bg-white shadow-[0_24px_60px_-16px_rgba(16,24,40,0.28)]"
        >
          <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
            <Avatar name={from} src={mentorPhoto} className="size-9 text-[12px]" />
            <div>
              <p className="text-[14px] font-semibold leading-tight">From {from}</p>
              <p className="text-[12px] text-muted">{role}</p>
            </div>
          </div>
          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {items.length ? (
              items.map((a) => (
                <li key={a.id} className="px-4 py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[14px] font-medium">{a.title}</p>
                    <time dateTime={a.at} className="shrink-0 text-[12px] text-muted">
                      {dateFmt.format(new Date(a.at))}
                    </time>
                  </div>
                  {a.body && <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-fg/70">{a.body}</p>}
                </li>
              ))
            ) : (
              <li className="px-4 py-8 text-center text-[13px] text-muted">No announcements yet. Updates from {from} will show up here.</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
