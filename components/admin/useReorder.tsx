"use client";

import { useEffect, useRef, useState } from "react";
import { placeAt } from "@/lib/content-order";
import { GripIcon } from "@/components/kit/icons";

type Item = { id: string; title: string };

const pick = ({ left, right, top, bottom }: DOMRect) => ({ left, right, top, bottom });

/** What scrolls when this list is too long: the list itself, something around it, or (null) the page */
function scrollerOf(list: HTMLElement | null) {
  for (let p = list; p && p !== document.body; p = p.parentElement) {
    if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

/**
 * Rearranging a list, or a grid of cards: drag by the dots (mouse or touch), or focus the dots and use the arrow keys.
 * While dragging, the others make room where the item would land. Escape puts it back.
 * Put `list` on the list, `data-item={id}` on every item, and `overlay` anywhere.
 */
export function useReorder<T extends Item>(items: T[], move: (item: T, index: number) => void, { word, grid = false }: { /** What one item is called, for screen readers */ word: string; grid?: boolean }) {
  const list = useRef<HTMLOListElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; index: number } | null>(null);
  const [message, setMessage] = useState("");

  const dragged = drag && items.find((x) => x.id === drag.id);
  const shown = dragged ? placeAt(items, dragged, drag.index) : items;

  // Moving an item takes the keyboard focus off its dots: put it back
  useEffect(() => {
    if (!refocus.current) return;
    list.current?.querySelector<HTMLElement>(`[data-grip="${refocus.current}"]`)?.focus();
    refocus.current = null;
  }, [items]);

  function place(item: T, index: number) {
    const next = placeAt(items, item, index);
    if (next.every((x, i) => x.id === items[i]!.id)) return;
    setMessage(`${item.title || "Untitled"} is now ${word} ${next.indexOf(item) + 1} of ${next.length}.`);
    move(item, index);
  }

  const boxes = () => [...(list.current?.querySelectorAll<HTMLElement>("[data-item]") ?? [])].map((el) => ({ id: el.dataset.item, ...pick(el.getBoundingClientRect()) }));

  /** Where the item would land for a pointer at this point */
  function indexAt(id: string, x: number, y: number) {
    // In a list: after all others whose middle is higher up
    if (!grid) return boxes().filter((r) => r.id !== id && (r.top + r.bottom) / 2 < y).length;
    // In a grid the cards stand in fixed places: it takes the one it's held over, or the nearest
    const away = boxes().map((r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)));
    return away.indexOf(Math.min(...away));
  }

  function grab(e: React.PointerEvent, item: T) {
    if (e.button !== 0) return;
    const from = { x: e.clientX, y: e.clientY };
    const at = { ...from };
    const scroller = scrollerOf(list.current);
    let index = items.findIndex((x) => x.id === item.id);
    let moving = false;
    let frame = 0;

    const update = () => {
      const next = indexAt(item.id, at.x, at.y);
      if (next !== index) setDrag({ id: item.id, index: (index = next) });
    };
    // Near the top or bottom edge, scroll along. The page's top edge is below its bars.
    const scroll = () => {
      const { top, bottom } = scroller?.getBoundingClientRect() ?? { top: 120, bottom: window.innerHeight };
      const speed = at.y < top + 48 ? (at.y - top - 48) / 5 : at.y > bottom - 48 ? (at.y - bottom + 48) / 5 : 0;
      if (speed) {
        (scroller ?? window).scrollBy(0, speed);
        update();
      }
      frame = requestAnimationFrame(scroll);
    };
    const onMove = (ev: PointerEvent) => {
      at.x = ev.clientX;
      at.y = ev.clientY;
      if (!moving) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < 5) return;
        moving = true;
        setDrag({ id: item.id, index });
        frame = requestAnimationFrame(scroll);
      }
      if (label.current) label.current.style.transform = `translate(${at.x + 14}px, ${at.y - 18}px)`;
      update();
    };
    const end = (drop: boolean) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      cancelAnimationFrame(frame);
      setDrag(null);
      if (drop && moving) place(item, index);
    };
    const onUp = () => end(true);
    const onCancel = () => end(false);
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && end(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
  }

  function keys(e: React.KeyboardEvent, item: T) {
    const all = boxes();
    // Up and down move a whole row
    const row = grid ? all.filter((r) => r.top === all[0]!.top).length : 1;
    const steps: Record<string, number | undefined> = { ArrowUp: -row, ArrowDown: row, ...(grid && { ArrowLeft: -1, ArrowRight: 1 }) };
    const by = steps[e.key];
    if (!by) return;
    e.preventDefault();
    const index = items.findIndex((x) => x.id === item.id) + by;
    if (index < 0 || index >= items.length) return;
    refocus.current = item.id;
    place(item, index);
  }

  const grip = (item: T, className = "") => (
    <button
      type="button"
      data-grip={item.id}
      aria-label={`Move ${item.title || "untitled"}`}
      title="Drag to move"
      onPointerDown={(e) => grab(e, item)}
      onKeyDown={(e) => keys(e, item)}
      className={`grid cursor-grab touch-none place-items-center rounded-lg transition-colors active:cursor-grabbing ${className}`}
    >
      <GripIcon />
    </button>
  );

  const overlay = (
    <>
      <p className="sr-only" aria-live="polite">
        {message}
      </p>
      {/* Follows the pointer */}
      <div ref={label} className={`pointer-events-none fixed left-0 top-0 z-50 max-w-72 truncate rounded-lg bg-fg px-3 py-2 text-[14px] font-medium text-white ${dragged ? "" : "invisible"}`} aria-hidden>
        {dragged ? dragged.title || "Untitled" : ""}
      </div>
    </>
  );

  return { list, shown, dragging: dragged ? dragged.id : null, grip, overlay };
}
