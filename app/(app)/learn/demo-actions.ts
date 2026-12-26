"use server";

/** MOCK: stand-in actions for the demo lessons (lib/dashboard-demo.ts). Delete with the mock data. */

import type { NoteState } from "./actions";

export async function demoNoop() {}

// Same shape as addNote (lesson id, state, form data), but saves nothing
export async function demoNote(...args: [string, NoteState, FormData]): Promise<NoteState> {
  void args;
  return { error: "This is a demo lesson, so notes aren't saved." };
}
