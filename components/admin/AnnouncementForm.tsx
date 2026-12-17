"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/app/(admin)/admin/content/actions";
import { Notice } from "@/components/auth/fields";
import { Button, TextArea, TextField } from "./controls";

export function AnnouncementForm({ action }: { action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);
  // Clear the fields after each post (each result is a new object, so this runs every time)
  useEffect(() => {
    if (state?.saved) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={formAction} className="space-y-5">
      {state?.error && <Notice>{state.error}</Notice>}
      {state?.saved && <Notice tone="success">Posted. Students see it on their dashboard.</Notice>}
      <TextField label="Title" name="title" required minLength={2} maxLength={120} placeholder="e.g. Live session this Saturday, 7 pm" />
      <TextArea label="Message (optional)" name="body" maxLength={2000} />
      <Button type="submit" pending={pending}>
        Post announcement
      </Button>
    </form>
  );
}
