"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { SearchItem } from "@/app/api/search/route";
import { icons } from "./icons";

const OPEN_EVENT = "palette:open";

/** Button that opens the palette (sidebar and mobile header) */
export function SearchButton({ variant, light = false }: { variant: "sidebar" | "icon"; /** Light student area */ light?: boolean }) {
  // Read in the browser only; the server render assumes a Mac
  const mac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => true,
  );
  const open = () => window.dispatchEvent(new Event(OPEN_EVENT));
  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={open}
        aria-label="Search"
        className={
          light
            ? "grid size-10 place-items-center rounded-full border border-line bg-white text-fg/70 transition-colors hover:border-line-strong hover:text-fg"
            : "grid size-8 place-items-center rounded-md text-fg/70 transition-colors hover:bg-surface-2 hover:text-fg"
        }
      >
        <icons.search />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      className={
        light
          ? "flex h-10 w-full items-center gap-2.5 rounded-xl border border-line bg-surface-2/60 px-3 text-[14px] text-muted transition-colors hover:border-line-strong hover:bg-white hover:text-fg/80"
          : "flex h-8 w-full items-center gap-2.5 rounded-md border border-line bg-bg px-2.5 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-fg/80"
      }
    >
      <icons.search />
      <span className="flex-1 text-left">Search</span>
      <kbd className="font-mono text-[11px] text-muted">{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}

/** ⌘K / Ctrl+K: jump to any page or lesson, and for admins any student or module */
export function CommandPalette({ light = false }: { light?: boolean }) {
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
      requestAnimationFrame(() => input.current?.focus());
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
        const res = await fetch(`/api/search?${new URLSearchParams({ q })}`, { signal: ctrl.signal });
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
      className={`fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh] ${light ? "bg-[#0b1230]/25 backdrop-blur-[2px]" : "bg-black/60"}`}
      onMouseDown={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        onMouseDown={(e) => e.stopPropagation()}
        className={`w-full max-w-xl overflow-hidden border bg-surface ${
          light ? "rounded-2xl border-line shadow-[0_30px_80px_-20px_rgba(16,24,40,0.35)]" : "rounded-lg border-line-strong shadow-2xl shadow-black/50"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <icons.search className="size-4 shrink-0 text-muted" />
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
            placeholder="Search lessons and pages…"
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-line px-1.5 py-px font-mono text-[11px] text-muted">Esc</kbd>
        </div>

        <div ref={list} id="palette-results" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-1.5">
          {groups.map((g) => (
            <div key={g.name} role="group" aria-labelledby={`palette-g-${g.name}`}>
              <p id={`palette-g-${g.name}`} className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium text-muted">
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
                  className={`flex cursor-pointer items-center justify-between gap-4 rounded-md px-2.5 py-2 text-sm ${item.index === active ? "bg-surface-2 text-fg" : "text-fg/80"}`}
                >
                  <span className="truncate">{item.label}</span>
                  {item.detail && <span className="shrink-0 truncate text-xs text-muted">{item.detail}</span>}
                </div>
              ))}
            </div>
          ))}
          {!loading && items.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted">No results for “{q}”.</p>}
        </div>

        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-muted">
          <span>↑↓ to move</span>
          <span>Enter to open</span>
        </div>
      </div>
    </div>
  );
}
