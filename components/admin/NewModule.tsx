"use client";

import { useState, useTransition } from "react";
import { startModule } from "@/app/(admin)/admin/content/actions";
import { reach } from "@/lib/reach";
import { Button, Spinner } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";

/** "New module" goes straight to its page, where everything is filled in. Nothing to answer first. */

function useNewModule() {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return {
    pending,
    error,
    open: () => {
      setError("");
      start(async () => {
        // It ends on the new module's page, so there's only an answer when it didn't work
        const result = await reach<{ error?: string } | void>(startModule);
        if (result?.error) setError(result.error);
      });
    },
  };
}

export function NewModuleButton() {
  const { pending, error, open } = useNewModule();
  return (
    <>
      {error && (
        <span role="alert" className="text-[13px] font-medium">
          {error}
        </span>
      )}
      <Button variant="primary" pending={pending} onClick={open}>
        {!pending && <Icon name="plus" />} New module
      </Button>
    </>
  );
}

/** The same as the last card in the gallery */
export function NewModuleCard() {
  const { pending, error, open } = useNewModule();
  return (
    <button type="button" onClick={open} disabled={pending} className="flex h-full min-h-52 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#a3a3a3] px-6 text-[15px] font-medium transition-colors hover:border-fg hover:bg-surface">
      <span className="grid size-11 place-items-center rounded-full border border-line-strong bg-surface">{pending ? <Spinner className="size-4" /> : <Icon name="plus" className="size-5" />}</span>
      New module
      {error && (
        <span role="alert" className="text-[13px] leading-snug">
          {error}
        </span>
      )}
    </button>
  );
}
