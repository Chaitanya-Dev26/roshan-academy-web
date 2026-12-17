"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/app/(admin)/admin/content/actions";
import { Notice } from "@/components/auth/fields";
import { Button, TextField } from "./controls";

/** Add a download link to a lesson */
export function ResourceForm({ action }: { action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.saved) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={formAction} className="space-y-4">
      {state?.error && <Notice>{state.error}</Notice>}
      <TextField label="Name" name="title" required minLength={2} maxLength={120} placeholder="e.g. Candlestick cheat sheet (PDF)" />
      <TextField
        label="Link"
        name="url"
        type="url"
        required
        placeholder="https://drive.google.com/…"
        hint="Google Drive or Dropbox link. Set sharing to “Anyone with the link”. Anyone who has the link can open it."
      />
      <Button type="submit" size="sm" pending={pending}>
        Add download
      </Button>
    </form>
  );
}
