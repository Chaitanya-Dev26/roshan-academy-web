"use client";

import { useState, useTransition } from "react";
import { saveNow } from "@/lib/autosave";
import { slugify } from "@/lib/course-meta";
import { Button } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { ActionButton, type Confirm } from "@/components/kit/Modal";
import { card, field, h2, label } from "@/components/kit/styles";

/** Rarely needed, so folded away: the page's address, deleting, and for a sub module moving it to another module */
export default function MoreOptions({ children }: { children: React.ReactNode }) {
  return (
    <details className={`${card} group`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-5 py-4 transition-colors hover:bg-surface-2/60 [&::-webkit-details-marker]:hidden">
        <span className={h2}>More options</span>
        <Icon name="down" className="text-fg/50 transition-transform group-open:rotate-180" stroke={1.6} />
      </summary>
      <div className="divide-y divide-line border-t border-line [&>*]:p-5">{children}</div>
    </details>
  );
}

/** Last part of the page's address. Give it `key={slug}`, so it follows a changed title. */
export function PageAddress({ slug, prefix, live, save }: { slug: string; prefix: string; live: boolean; save: (slug: string) => Promise<{ error?: string }> }) {
  const [value, setValue] = useState(slug);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const next = slugify(value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await saveNow(() => save(next));
          setError(result.error ?? "");
        });
      }}
    >
      <label htmlFor={`address-${prefix}`} className={label}>
        Page address
      </label>
      <div className="mt-1.5 flex gap-2">
        <span className="flex min-w-0 flex-1 items-center">
          <span className="max-w-[45%] shrink-0 truncate rounded-l-lg border border-r-0 border-line-strong bg-surface-2 px-3 text-[14px] leading-[38px] text-muted">{prefix}</span>
          <input id={`address-${prefix}`} value={value} maxLength={80} spellCheck={false} onChange={(e) => setValue(e.target.value)} className={`${field} h-10 rounded-l-none`} />
        </span>
        <Button type="submit" pending={pending} disabled={!next || next === slug}>
          Change
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-[13px] font-medium">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{live ? "Links people saved stop working if you change it." : "It follows the title until you publish."}</p>
      )}
    </form>
  );
}

export function DeleteOption({ what, detail, confirm, action }: { what: string; detail: string; confirm: Confirm; action: () => Promise<void> }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 max-w-md">
        <p className={label}>Delete this {what}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{detail}</p>
      </div>
      <ActionButton action={action} confirm={confirm}>
        <Icon name="trash" /> Delete {what}
      </ActionButton>
    </div>
  );
}
