"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { SearchItem } from "@/app/api/search/route";
import { Icon } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";

const OPEN_EVENT = "palette:open";

/** Opens search. `bar` looks like a search field (top bar on wide screens), `icon` is for phones. */
export function SearchButton({ variant }: { variant: "bar" | "icon" }) {
  // Read in the browser only; the server render assumes a Mac
  const mac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => true,
  );
  const open = () => window.dispatchEvent(new Event(OPEN_EVENT));
  if (variant === "icon") {
    return (
      <button type="button" onClick={open} aria-label="Search" className={button("quiet", "icon")}>
        <Icon name="search" className="size-5" />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      className="flex h-10 w-full items-center gap-2.5 rounded-lg border border-line-strong bg-surface px-3 text-[14px] text-muted transition-colors hover:border-fg/35 hover:text-fg"
    >
      <Icon name="search" />
      <span className="flex-1 text-left">Search</span>
      <kbd className="font-sans text-[12px]">{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}

/** ⌘K / Ctrl+K: jump to any page or lesson, and for admins any student or module */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  // Open with ⌘K / Ctrl+K, or the search buttons
  useEffect(() => {
    const show = () => {
      returnFocus.current = document.activeElement as HTMLElement | null;
      setQ("");
      setActive(0);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (open) setOpen(false);
        else show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
    };
  }, [open]);

  // Reset and focus on open; give focus back on close
  useEffect(() => {
    if (open) {
      // Right away: a moment later, and the first letters typed after ⌘K would be lost
      input.current?.focus();
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      returnFocus.current?.focus?.();
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Fetch results as you type (short debounce; older requests are cancelled)
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?${new URLSearchParams({ q, ...(window.location.pathname.startsWith("/admin") ? { area: "admin" } : {}) })}`, { signal: ctrl.signal });
        if (res.ok) {
          setItems(((await res.json()) as { items: SearchItem[] }).items);
          setActive(0);
        }
      } catch {
        // Aborted or offline: keep the last results
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, open]);

  const groups = useMemo(() => {
    const out: { name: string; items: (SearchItem & { index: number })[] }[] = [];
    items.forEach((item, index) => {
      let g = out.find((x) => x.name === item.group);
      if (!g) out.push((g = { name: item.group, items: [] }));
      g.items.push({ ...item, index });
    });
    return out;
  }, [items]);

  function go(item: SearchItem | undefined) {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  }

  // Keep the highlighted row in view
  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-fg/45 px-4 pt-[12vh]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl bg-surface shadow-[0_24px_64px_-16px_rgb(0_0_0/0.35)]"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Icon name="search" className="size-4 text-muted" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, items.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(items[active]);
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={items[active] ? `palette-${active}` : undefined}
            placeholder="Search"
            className="h-13 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          />
          <kbd className="rounded-md border border-line-strong px-1.5 font-sans text-[12px] text-muted">Esc</kbd>
        </div>

        <div ref={list} id="palette-results" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-1.5">
          {groups.map((g) => (
            <div key={g.name} role="group" aria-labelledby={`palette-g-${g.name}`}>
              <p id={`palette-g-${g.name}`} className="px-3 pb-1 pt-3 text-[12px] font-medium text-muted">
                {g.name}
              </p>
              {g.items.map((item) => (
                <div
                  key={item.href + item.index}
                  id={`palette-${item.index}`}
                  data-index={item.index}
                  role="option"
                  aria-selected={item.index === active}
                  onMouseMove={() => setActive(item.index)}
                  onClick={() => go(item)}
                  className={`flex cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-[14px] ${item.index === active ? "bg-surface-2 text-fg" : "text-fg/80"}`}
                >
                  <span className="truncate">{item.label}</span>
                  {item.detail && <span className="shrink-0 truncate text-[13px] text-muted">{item.detail}</span>}
                </div>
              ))}
            </div>
          ))}
          {!loading && items.length === 0 && <p className="px-3 py-8 text-center text-[14px] text-muted">No results for “{q}”.</p>}
        </div>

        <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[12px] text-muted">
          <span>↑↓ to move</span>
          <span>Enter to open</span>
        </div>
      </div>
    </div>
  );
}
