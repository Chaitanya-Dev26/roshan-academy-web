"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/(admin)/admin/content/actions";
import { Notice } from "@/components/auth/fields";
import { slugify, tierLabels, tiers, type Tier } from "@/lib/course-meta";
import { Button, Checkbox, Select, TextArea, TextField } from "./controls";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

type Common = {
  action: Action;
  submitLabel: string;
  defaults?: { title?: string; slug?: string; description?: string; published?: boolean };
};

function useSlug(initialTitle = "", initialSlug = "") {
  const [title, setTitle] = useState(initialTitle);
  const [slug, setSlug] = useState(initialSlug);
  // Until the slug is typed by hand it follows the title
  const [touched, setTouched] = useState(Boolean(initialSlug));
  return {
    title,
    slug: touched ? slug : slugify(title),
    onTitle: (e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value),
    onSlug: (e: React.ChangeEvent<HTMLInputElement>) => {
      setTouched(true);
      setSlug(e.target.value);
    },
  };
}

function Status({ state }: { state: FormState }) {
  if (state?.error) return <Notice>{state.error}</Notice>;
  if (state?.saved) return <Notice tone="success">Saved.</Notice>;
  return null;
}

export function ModuleForm({ action, submitLabel, defaults = {}, minTier = "starter" }: Common & { minTier?: Tier }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const s = useSlug(defaults.title, defaults.slug);
  return (
    <form action={formAction} className="space-y-5">
      <Status state={state} />
      <TextField label="Title" name="title" required minLength={2} maxLength={120} value={s.title} onChange={s.onTitle} placeholder="e.g. Price Action" />
      <TextField
        label="URL name"
        name="slug"
        value={s.slug}
        onChange={s.onSlug}
        maxLength={80}
        pattern="[a-z0-9]+(-[a-z0-9]+)*"
        hint="Used in the lesson address, e.g. /learn/price-action. Lowercase letters, numbers and dashes."
      />
      <TextArea label="Description" name="description" defaultValue={defaults.description} maxLength={2000} />
      <Select
        label="Lowest plan that can watch"
        name="minTier"
        defaultValue={minTier}
        options={tiers.map((t) => ({ value: t, label: tierLabels[t] }))}
        hint="Students on this plan or a higher one get access."
      />
      <Checkbox label="Published" name="published" defaultChecked={defaults.published} hint="Drafts are hidden from students." />
      <Button type="submit" pending={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}

export function LessonForm({ action, submitLabel, defaults = {}, isFreePreview = false }: Common & { isFreePreview?: boolean }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const s = useSlug(defaults.title, defaults.slug);
  return (
    <form action={formAction} className="space-y-5">
      <Status state={state} />
      <TextField label="Title" name="title" required minLength={2} maxLength={120} value={s.title} onChange={s.onTitle} placeholder="e.g. Reading a candlestick" />
      <TextField label="URL name" name="slug" value={s.slug} onChange={s.onSlug} maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" hint="Lowercase letters, numbers and dashes." />
      <TextArea label="Description" name="description" defaultValue={defaults.description} maxLength={2000} />
      <Checkbox label="Free preview" name="isFreePreview" defaultChecked={isFreePreview} hint="Anyone with a free account can watch this lesson." />
      <Checkbox label="Published" name="published" defaultChecked={defaults.published} hint="Drafts are hidden from students." />
      <Button type="submit" pending={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}

/** A small form button for a bound server action, with an optional confirm prompt */
export function ActionButton({
  action,
  confirm,
  children,
  variant = "ghost",
  label,
}: {
  action: () => Promise<void>;
  confirm?: string;
  children: React.ReactNode;
  variant?: "primary" | "ghost" | "danger";
  label?: string;
}) {
  const [, formAction, pending] = useActionState(async () => {
    await action();
    return undefined;
  }, undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <Button type="submit" variant={variant} size="sm" pending={pending} aria-label={label}>
        {children}
      </Button>
    </form>
  );
}
