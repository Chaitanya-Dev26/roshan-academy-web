import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Texts that save themselves: a moment after the typing stops, when the field is left, and when its page is.
 * What's typed is kept here, outside React, until the server has it. So moving around never shows an older text,
 * other places can show a title while it's being typed, and one "Saved" speaks for every field.
 */

type Result = { error?: string };
type Save = (value: string) => Promise<Result>;
type Options = {
  /** The text as the server stores it, to know whether there's anything new to save */
  clean?: (value: string) => string;
  /** Never saved empty: a field that was emptied gets its last text back */
  required?: boolean;
};

const WAIT_MS = 700;
const OFFLINE = "Couldn't save. Check your connection.";

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const changed = () => listeners.forEach((l) => l());

// ---------------- "Saving…" and "Saved" ----------------

export type SaveState = { phase: "idle" | "saving" | "saved" | "failed"; error?: string };
const IDLE: SaveState = { phase: "idle" };
let state = IDLE;
/** What isn't saved yet, by name. One with an error stays here until it's saved after all. */
const unsaved = new Map<string, Result>();

export const saveState = () => state;
export const useSaveState = () => useSyncExternalStore(subscribe, saveState, () => IDLE);

const askFirst = (e: Event) => e.preventDefault();

function report(name: string, entry: Result | null) {
  if (entry) unsaved.set(name, entry);
  else if (!unsaved.delete(name)) return;
  const error = [...unsaved.values()].find((e) => e.error)?.error;
  const phase = error ? "failed" : unsaved.size ? "saving" : "saved";
  if (phase === state.phase && error === state.error) return;
  state = { phase, error };
  // Closing the tab now would lose the last words
  if (phase === "saved") window.removeEventListener("beforeunload", askFirst);
  else window.addEventListener("beforeunload", askFirst);
  changed();
}

/** Send everything now: for "Try again" */
export const saveAll = () => savers.forEach((s) => void s.send());

/** Send everything and wait for it, before something that needs the newest texts */
export function whenSaved() {
  saveAll();
  return new Promise<void>((done) => {
    const check = () => {
      if (state.phase === "saving") return;
      listeners.delete(check);
      done();
    };
    listeners.add(check);
    check();
  });
}

let changes = 0;
/** For changes that aren't typed (a switch, a new order, a picture): "Saving…" shows while it runs */
export async function saveNow<T extends object>(run: () => Promise<T>): Promise<T | { error: string }> {
  const name = `change ${++changes}`;
  report(name, {});
  const result = await run().catch(() => ({ error: OFFLINE }));
  report(name, null);
  return result;
}

// ---------------- One text ----------------

/** Every text opened so far, by name. Moving away and back finds it as it was left. */
const savers = new Map<string, TextSaver>();

export class TextSaver {
  value: string;
  private readonly name: string;
  private readonly options: Options;
  private save: Save = async () => ({});
  /** The last text the server gave us, the last one we sent, and the last one it confirmed */
  private seen: string;
  private sent: string;
  private confirmed: string;
  private sending = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(name: string, saved: string, options: Options = {}) {
    this.name = name;
    this.options = options;
    this.value = saved;
    this.seen = saved;
    this.sent = this.confirmed = this.clean(saved);
  }

  /** The one for this name, made on first use. On the server nothing is kept: it's shared by everybody. */
  static of(name: string, saved: string, options?: Options) {
    const known = savers.get(name);
    if (known) return known;
    const saver = new TextSaver(name, saved, options);
    if (typeof window !== "undefined") savers.set(name, saver);
    return saver;
  }

  private clean(value: string) {
    return this.options.clean ? this.options.clean(value) : value.trim();
  }

  /** Typed or sent, but not known to be saved */
  get busy() {
    return this.sending > 0 || this.clean(this.value) !== this.sent;
  }

  /** Is this text at least as new as the one the server gave the page? */
  knows(saved: string) {
    return this.busy || saved === this.seen || this.clean(saved) === this.sent;
  }

  use(save: Save) {
    this.save = save;
  }

  /** A newer text from the server. What's typed here wins. */
  adopt(saved: string) {
    if (saved === this.seen) return;
    this.seen = saved;
    // Our own text coming back: leave the field alone, there may be a space or an empty line being typed
    if (this.busy || this.clean(saved) === this.sent) return;
    this.value = saved;
    this.sent = this.confirmed = this.clean(saved);
    changed();
  }

  type = (value: string) => {
    this.value = value;
    clearTimeout(this.timer);
    // Back to what's saved, or only an empty line more: nothing to do
    if (!this.busy) report(this.name, null);
    else {
      this.timer = setTimeout(this.send, WAIT_MS);
      report(this.name, {});
    }
    changed();
  };

  send = async () => {
    clearTimeout(this.timer);
    const next = this.clean(this.value);
    if (next === this.sent || (this.options.required && !next)) {
      if (!this.sending) report(this.name, null);
      return;
    }
    this.sent = next;
    this.sending++;
    report(this.name, {});
    const result: Result = await this.save(next).catch(() => ({ error: OFFLINE }));
    this.sending--;
    if (result.error) {
      if (this.sent === next) this.sent = this.confirmed;
      report(this.name, { error: result.error });
    } else {
      this.confirmed = next;
      if (!this.busy) report(this.name, null);
    }
  };

  /** The field was left */
  leave = () => {
    if (this.options.required && !this.clean(this.value)) {
      this.value = this.sent;
      changed();
    }
    void this.send();
  };
}

/** `saved` is the text from the server, `save` stores a new one. Show `value`, and call `type` on every change. */
export function useAutosave(name: string, saved: string, save: Save, options?: Options) {
  const [saver] = useState(() => TextSaver.of(name, saved, options));
  const value = useSyncExternalStore(subscribe, () => saver.value, () => saved);
  useEffect(() => saver.use(save));
  useEffect(() => saver.adopt(saved), [saver, saved]);
  // Also runs when the page is hidden by going to another one
  useEffect(() => () => void saver.send(), [saver]);
  return { value, type: saver.type, leave: saver.leave };
}

/** What a field holds right now, for places that show the same text */
export function newest(name: string, saved: string) {
  const saver = savers.get(name);
  return saver?.knows(saved) ? saver.value.trim() : saved;
}
export const useNewest = (name: string, saved: string) => useSyncExternalStore(subscribe, () => newest(name, saved), () => saved);
