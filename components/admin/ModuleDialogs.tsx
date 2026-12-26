"use client";

import { useActionState, useState } from "react";
import { addLesson, createModule, type FormState } from "@/app/(admin)/admin/content/actions";
import { tierLabels, tiers } from "@/lib/course-meta";
import { Button, Select, TextArea, TextField } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { Modal } from "@/components/kit/Modal";
import type { ButtonVariant } from "@/components/kit/styles";
import { Notice } from "@/components/kit/ui";

/** Runs a form action and closes the dialog once it has saved */
function useDialogForm(action: (s: FormState, f: FormData) => Promise<FormState>) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(async (s: FormState, f: FormData) => {
    const next = await action(s, f);
    if (next?.saved) setOpen(false);
    return next;
  }, undefined);
  return { open, setOpen, error: state?.error, formAction, pending };
}

const Buttons = ({ close, pending, label }: { close: () => void; pending: boolean; label: string }) => (
  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
    <Button onClick={close}>Cancel</Button>
    <Button type="submit" variant="primary" pending={pending}>
      {label}
    </Button>
  </div>
);

export function NewModuleButton({ variant = "secondary" }: { variant?: ButtonVariant }) {
  const d = useDialogForm(createModule);
  return (
    <>
      <Button variant={variant} onClick={() => d.setOpen(true)}>
        <Icon name="plus" /> New module
      </Button>
      <Modal open={d.open} onClose={() => d.setOpen(false)} title="New module" description="It starts as a draft at the end of the course.">
        <form action={d.formAction} className="space-y-5">
          {d.error && <Notice tone="error">{d.error}</Notice>}
          <TextField label="Title" name="title" required minLength={2} maxLength={120} placeholder="e.g. Price Action" data-autofocus />
          <TextArea label="Short description (optional)" name="description" maxLength={2000} rows={3} placeholder="One or two sentences for the course page" />
          <Select label="Who can watch" name="minTier" defaultValue="starter" options={tierOptions} />
          <Buttons close={() => d.setOpen(false)} pending={d.pending} label="Create module" />
        </form>
      </Modal>
    </>
  );
}

/** "Starter and higher": what a module's lowest plan means */
export const tierOptions = tiers.map((t, i) => ({ value: t, label: i === tiers.length - 1 ? `${tierLabels[t]} plan only` : i === 0 ? "Every plan" : `${tierLabels[t]} plan and higher` }));

/** Add a lesson before its video exists, e.g. to plan the module */
export function AddLessonButton({ moduleId, moduleTitle }: { moduleId: string; moduleTitle: string }) {
  const d = useDialogForm(addLesson.bind(null, moduleId));
  return (
    <>
      <Button variant="quiet" size="sm" onClick={() => d.setOpen(true)}>
        <Icon name="plus" /> Add lesson
      </Button>
      <Modal open={d.open} onClose={() => d.setOpen(false)} title="Add a lesson" description={`A draft at the end of ${moduleTitle}. You can upload its video later.`}>
        <form action={d.formAction} className="space-y-5">
          {d.error && <Notice tone="error">{d.error}</Notice>}
          <TextField label="Title" name="title" required minLength={2} maxLength={120} placeholder="e.g. Reading a candlestick" data-autofocus />
          <Buttons close={() => d.setOpen(false)} pending={d.pending} label="Add lesson" />
        </form>
      </Modal>
    </>
  );
}
