"use client";

import type { FormState } from "@/app/(admin)/admin/content/actions";
import { tierLabels, tiers } from "@/lib/course-meta";
import { useServerForm } from "@/lib/reach";
import { Button, Select, TextField } from "@/components/kit/controls";
import { Notice } from "@/components/kit/ui";

/** Give a student a plan without payment */
export function GrantForm({ action, hasGrant }: { action: (s: FormState, f: FormData) => Promise<FormState>; hasGrant: boolean }) {
  const { state, pending, onSubmit } = useServerForm(action, { clear: true });
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {state?.error && !pending && <Notice tone="error">{state.error}</Notice>}
      {/* Hidden again once the access is removed */}
      {state?.saved && hasGrant && !pending && <Notice tone="success">Access given.</Notice>}
      <Select label="Plan" name="tier" defaultValue="pro" options={tiers.map((t) => ({ value: t, label: tierLabels[t] }))} />
      <TextField label="Until" name="until" type="date" hint="Leave empty for no end date." />
      <TextField label="Note for yourself (optional)" name="note" maxLength={200} placeholder="e.g. Scholarship" />
      {hasGrant && <p className="text-[13px] leading-relaxed text-muted">This replaces the access they have from you now.</p>}
      <Button type="submit" variant="primary" pending={pending} className="w-full">
        Give access
      </Button>
    </form>
  );
}
