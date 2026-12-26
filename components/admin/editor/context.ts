"use client";

import { createContext, useContext } from "react";
import type { EditorLesson, EditorModule } from "@/lib/admin";

/** What every part of the module editor can see and do */
type Editor = {
  module: EditorModule;
  /** The sub module that's open, or null on the module's own page */
  lesson: EditorLesson | null;
  /** False until the video service is connected */
  uploadsEnabled: boolean;
  /** Show a change at once and save it in the background. If that fails, what's saved comes back with a message. */
  change: (show: (m: EditorModule) => EditorModule, save: () => Promise<{ error?: string }>) => void;
  /** Say what went wrong, at the top of the page */
  say: (problem: string) => void;
};

export const EditorContext = createContext<Editor | null>(null);

export function useEditor() {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("useEditor only works inside the module editor");
  return editor;
}

/** The module with one of its sub modules changed */
export const withLesson = (id: string, changes: Partial<EditorLesson>) => (m: EditorModule): EditorModule => ({
  ...m,
  lessons: m.lessons.map((l) => (l.id === id ? { ...l, ...changes } : l)),
});

export const editorPath = (moduleId: string, lessonId?: string) => `/admin/content/${moduleId}${lessonId ? `/${lessonId}` : ""}`;

/** Name of a title's field in lib/autosave.ts, for places that show it while it's being typed */
export const titleOf = (id: string) => `title:${id}`;
