"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(admin)/admin/content/actions";
import { Notice } from "@/components/auth/fields";
import { Button, TextField } from "@/components/admin/controls";

type Action = (s: FormState, f: FormData) => Promise<FormState>;

export function NameForm({ action, name, email }: { action: Action; name: string; email: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Notice>{state.error}</Notice>}
      {state?.saved && <Notice tone="success">Saved.</Notice>}
      <TextField label="Name" name="name" defaultValue={name} required minLength={2} maxLength={80} autoComplete="name" />
      <TextField label="Email" value={email} readOnly disabled hint="Your email can't be changed here. Contact support if you need to." />
      <Button type="submit" pending={pending}>
        Save
      </Button>
    </form>
  );
}

export function PasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    // key: clear the fields after a successful change
    <form key={state?.saved ? "done" : "form"} action={formAction} className="space-y-5">
      {state?.error && <Notice>{state.error}</Notice>}
      {state?.saved && <Notice tone="success">Password changed. Your other devices have been logged out.</Notice>}
      <TextField label="Current password" name="currentPassword" type="password" required autoComplete="current-password" />
      <TextField label="New password" name="newPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" hint="At least 8 characters." />
      <TextField label="Confirm new password" name="confirm" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
      <Button type="submit" pending={pending}>
        Change password
      </Button>
    </form>
  );
}
