"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(admin)/admin/content/actions";
import { Notice } from "@/components/auth/fields";
import { tierLabels, tiers } from "@/lib/course-meta";
import { Button, Select, TextField } from "./controls";

/** Give a student a plan without payment */
export function GrantForm({ action, hasGrant }: { action: (s: FormState, f: FormData) => Promise<FormState>; hasGrant: boolean }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Notice>{state.error}</Notice>}
      {/* Hidden again once the grant is removed */}
      {state?.saved && hasGrant && <Notice tone="success">Access given.</Notice>}
      <Select label="Plan" name="tier" defaultValue="pro" options={tiers.map((t) => ({ value: t, label: tierLabels[t] }))} />
      <TextField label="Access until" name="until" type="date" hint="Leave empty for no end date." />
      <TextField label="Note (optional)" name="note" maxLength={200} placeholder="e.g. Scholarship, refund, friend" />
      {hasGrant && <p className="text-xs text-muted">This replaces the access you gave before.</p>}
      <Button type="submit" pending={pending}>
        Give access
      </Button>
    </form>
  );
}
