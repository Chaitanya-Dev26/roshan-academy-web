"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";
import { usePopover } from "./usePopover";

type Item = { id: string; title: string; body: string; at: string };

// When the student last opened the bell, kept per device so no database change is needed
const KEY = "announcements-seen";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const readSeen = () => localStorage.getItem(KEY) ?? "";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default function BellMenu({ items, from }: { items: Item[]; from: string }) {
  const { open, setOpen, root } = usePopover();
  // null on the server and before hydration: no count until we know
  const seen = useSyncExternalStore(subscribe, readSeen, () => null);
  const unread = seen === null ? 0 : items.filter((a) => a.at > seen).length;

  function toggle() {
    setOpen((o) => !o);
    if (!open && items[0]) {
      localStorage.setItem(KEY, items[0].at);
      listeners.forEach((fn) => fn());
    }
  }

  return (
    <div ref={root} className="relative">
      <button type="button" onClick={toggle} aria-expanded={open} aria-haspopup="dialog" aria-label={unread ? `Announcements, ${unread} new` : "Announcements"} className={`${button("quiet", "icon")} relative`}>
        <Icon name="bell" className="size-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-fg px-1 text-[12px] font-semibold leading-none text-white ring-2 ring-surface" aria-hidden>
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Announcements"
          className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-[0_16px_40px_-12px_rgb(0_0_0/0.22)] lg:absolute lg:inset-x-auto lg:right-0 lg:top-full lg:mt-2 lg:w-[360px]"
        >
          <p className="border-b border-line px-4 py-3.5 text-[14px] font-semibold">From {from}</p>
          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {items.map((a) => (
              <li key={a.id} className="px-4 py-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[14px] font-medium">{a.title}</p>
                  <time dateTime={a.at} className="shrink-0 text-[12px] text-muted">
                    {dateFmt.format(new Date(a.at))}
                  </time>
                </div>
                {a.body && <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-fg/75">{a.body}</p>}
              </li>
            ))}
            {items.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-muted">No announcements yet. Updates from {from} show up here.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
