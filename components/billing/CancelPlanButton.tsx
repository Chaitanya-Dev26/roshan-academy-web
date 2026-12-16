"use client";

import { useActionState } from "react";
import { Notice } from "@/components/auth/fields";
import { Button } from "@/components/admin/controls";
import type { CancelState } from "@/app/(app)/billing/actions";

export function CancelPlanButton({ action, confirm }: { action: () => Promise<CancelState>; confirm: string }) {
  const [state, formAction, pending] = useActionState(async () => action(), undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
      className="space-y-3"
    >
      {state?.error && <Notice>{state.error}</Notice>}
      <Button type="submit" variant="danger" size="sm" pending={pending}>
        Cancel plan
      </Button>
    </form>
  );
}
