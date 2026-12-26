"use client";

import { useEffect, useRef } from "react";
import { saveLesson, saveModule } from "@/app/(admin)/admin/content/actions";
import type { EditorLesson, EditorModule } from "@/lib/admin";
import { lines } from "@/lib/course-meta";
import { useAutosave } from "@/lib/autosave";
import { Button } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";

/** Texts that are edited right where students read them, and save themselves */

const asList = { clean: (v: string) => lines(v).join("\n") };
const rules = { title: { required: true }, description: {}, about: {}, outcomes: asList, requirements: asList, audience: asList };

export const useModuleText = (m: EditorModule, name: keyof typeof rules) => useAutosave(`${name}:${m.id}`, m[name], (value) => saveModule(m.id, { [name]: value }), rules[name]);
export const useLessonText = (l: EditorLesson, name: "title" | "description") => useAutosave(`${name}:${l.id}`, l[name], (value) => saveLesson(l.id, { [name]: value }), rules[name]);
export type Text = ReturnType<typeof useAutosave>;

const tones = {
  /** On the dark band: outlined, so it's clear that it can be typed in, and nearly solid, so any picture can be behind it */
  dark: "border-white/30 bg-[#1c1c1c]/80 text-white placeholder:text-white/60 hover:border-white/55 focus:border-white focus:bg-[#0a0a0a]/90",
  /** On a white card: an ordinary field */
  light: "border-line-strong bg-surface text-fg placeholder:text-muted/80 hover:border-fg/35 focus:border-fg focus:shadow-[0_0_0_1px_var(--fg)]",
};

/** A text box that is as tall as its text */
export function GrowingText({ tone = "light", className = "", value, onBlur, ...props }: Omit<React.ComponentProps<"textarea">, "value"> & { tone?: keyof typeof tones; value: string }) {
  // The same text lies invisibly under the box and gives it its height
  const shape = `col-start-1 row-start-1 w-full min-w-0 whitespace-pre-wrap break-words rounded-lg border px-3 ${className}`;
  return (
    <span className="grid">
      <span aria-hidden className={`${shape} invisible border-transparent`}>
        {value || props.placeholder}
        {"\u200b"}
      </span>
      <textarea
        rows={1}
        value={value}
        // Going to another window, to copy something there, isn't leaving the field: it's still the active one here
        onBlur={(e) => document.activeElement !== e.currentTarget && onBlur?.(e)}
        {...props}
        className={`${shape} resize-none overflow-hidden outline-none transition-colors ${tones[tone]}`}
      />
    </span>
  );
}

/** Is a mouse button or finger down right now? */
let held = false;
if (typeof window !== "undefined") {
  const press = (down: boolean) => () => void (held = down);
  window.addEventListener("pointerdown", press(true), true);
  window.addEventListener("pointerup", press(false), true);
  window.addEventListener("pointercancel", press(false), true);
}

/**
 * Runs once the mouse button or finger is up again. Clicking a button leaves the field first, and if the page changed
 * its height at that moment, the button would move away and the click would miss it.
 */
export function afterPress(run: () => void) {
  const wait = () => void setTimeout(() => (held ? requestAnimationFrame(wait) : run()));
  wait();
}

const withoutBullet = (line: string) => line.replace(/^\s*(?:[-*•–·]|\d+[.)])\s+/, "").trim();

/**
 * A list with one point per line. Enter goes to the next point, Backspace at the start of one joins it to the point
 * above, and pasted lines become points of their own. There's never more than one empty point to fill in.
 */
export function Points({ label, placeholder, mark, text, onEmpty }: { label: string; placeholder: string; /** Before each point, as students see it */ mark: React.ReactNode; text: Text; /** Left without any points */ onEmpty: () => void }) {
  const list = useRef<HTMLUListElement>(null);
  const caret = useRef<{ row: number; at: number } | null>(null);
  const rows = text.value.split("\n");

  function goTo(row: number, at: number) {
    const box = list.current?.querySelectorAll("textarea")[row];
    box?.focus();
    box?.setSelectionRange(at, at);
  }

  // After adding or removing a point, carry on typing in the right one
  useEffect(() => {
    const go = caret.current;
    caret.current = null;
    if (go) goTo(go.row, go.at);
  }, [text.value]);

  function set(next: string[], row: number, at = next[row]?.length ?? 0) {
    caret.current = { row, at };
    text.type(next.join("\n"));
  }

  function add() {
    const empty = rows.findIndex((r) => !r.trim());
    if (empty >= 0) goTo(empty, 0);
    else set([...rows, ""], rows.length, 0);
  }

  function onChange(i: number, value: string) {
    if (!value.includes("\n")) return text.type(rows.with(i, value).join("\n"));
    const pasted = value.split("\n").map(withoutBullet).filter(Boolean);
    set(rows.toSpliced(i, 1, ...pasted), i + Math.max(0, pasted.length - 1));
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>, i: number) {
    const { selectionStart: from, selectionEnd: to, value } = e.currentTarget;
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (value.slice(from).trim()) set(rows.toSpliced(i, 1, value.slice(0, from), value.slice(to)), i + 1, 0);
      else if (rows[i + 1]?.trim() === "") goTo(i + 1, 0);
      else if (value.trim()) set(rows.toSpliced(i + 1, 0, ""), i + 1, 0);
    } else if (e.key === "Backspace" && i > 0 && from === 0 && to === 0) {
      e.preventDefault();
      set(rows.toSpliced(i - 1, 2, rows[i - 1]! + value), i - 1, rows[i - 1]!.length);
    }
  }

  // The newest text, for the tidy-up that comes a moment after the list is left
  const latest = useRef(text);
  useEffect(() => void (latest.current = text));

  function onBlur(e: React.FocusEvent<HTMLDivElement>) {
    const box = e.currentTarget;
    const isInside = () => box.contains(document.activeElement);
    // To another point, or to another window
    if (box.contains(e.relatedTarget) || isInside()) return;
    text.leave();
    // Left for good: empty points go
    afterPress(() => {
      if (isInside()) return;
      const { value, type } = latest.current;
      const tidy = lines(value).join("\n");
      if (tidy !== value) type(tidy);
      if (!tidy) onEmpty();
    });
  }

  return (
    <div onBlur={onBlur}>
      <ul ref={list} className="space-y-2">
        {rows.map((row, i) => (
          <li key={i} className="group flex items-start gap-2">
            <span className="grid h-[42px] w-5 shrink-0 place-items-center">{mark}</span>
            <span className="min-w-0 flex-1">
              <GrowingText aria-label={`${label}, point ${i + 1}`} value={row} placeholder={placeholder} onChange={(e) => onChange(i, e.target.value)} onKeyDown={(e) => onKeyDown(e, i)} className="py-2 text-[15px] leading-6" />
            </span>
            <button type="button" aria-label={`Remove point ${i + 1}`} title="Remove" onClick={() => set(rows.length > 1 ? rows.toSpliced(i, 1) : [""], Math.max(0, i - 1))} className={`${button("quiet", "icon")} mt-[3px]`}>
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      <Button variant="quiet" size="sm" className="ml-5 mt-2" onClick={add}>
        <Icon name="plus" /> Add a point
      </Button>
    </div>
  );
}
