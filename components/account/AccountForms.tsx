"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(admin)/admin/content/actions";
import { TextField } from "@/components/kit/controls";
import { SaveRow } from "@/components/kit/SaveRow";

type Action = (s: FormState, f: FormData) => Promise<FormState>;

export function NameForm({ action, name, email }: { action: Action; name: string; email: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-5">
      <TextField label="Name" name="name" defaultValue={name} required minLength={2} maxLength={80} autoComplete="name" />
      <TextField label="Email" value={email} readOnly disabled hint="Need to change your email? Contact us and we'll do it for you." />
      <SaveRow state={state} pending={pending} label="Save name" />
    </form>
  );
}

export function PasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    // key: clear the fields after a successful change
    <form key={state?.saved ? "done" : "form"} action={formAction} className="space-y-5">
      <TextField label="Current password" name="currentPassword" type="password" required autoComplete="current-password" />
      <TextField label="New password" name="newPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" hint="At least 8 characters." />
      <TextField label="Confirm new password" name="confirm" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
      <SaveRow state={state} pending={pending} label="Change password" saved="Changed. Your other devices are logged out." />
    </form>
  );
}
