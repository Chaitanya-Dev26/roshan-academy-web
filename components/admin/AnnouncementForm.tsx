"use client";

import { postAnnouncement } from "@/app/(admin)/admin/announcements/actions";
import { useServerForm } from "@/lib/reach";
import { Button, TextArea, TextField } from "@/components/kit/controls";
import { Notice } from "@/components/kit/ui";

export function AnnouncementForm() {
  const { state, pending, onSubmit } = useServerForm(postAnnouncement, { clear: true });
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {state?.error && !pending && <Notice tone="error">{state.error}</Notice>}
      {state?.saved && !pending && <Notice tone="success">Posted. Students see it under the bell.</Notice>}
      <TextField label="Title" name="title" required minLength={2} maxLength={120} placeholder="e.g. Live session this Saturday, 7 pm" />
      <TextArea label="Message (optional)" name="body" maxLength={2000} rows={5} />
      <Button type="submit" variant="primary" pending={pending} className="w-full">
        Post announcement
      </Button>
    </form>
  );
}
