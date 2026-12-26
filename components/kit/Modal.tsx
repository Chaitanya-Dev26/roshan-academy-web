"use client";

import { useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { reach } from "@/lib/reach";
import { Button } from "./controls";
import { Icon } from "./icons";
import { Notice } from "./ui";
import { button, type ButtonSize, type ButtonVariant } from "./styles";

/**
 * Dialog on the native <dialog> element: the browser keeps focus inside and closes it on Escape.
 * It closes itself when its page is hidden (Next keeps recent pages in memory, so it would reopen otherwise).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !open) return;
    if (!el.open) el.showModal();
    // By default the browser focuses the first control, which is the close button
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-t`}
      aria-describedby={description ? `${id}-d` : undefined}
      // Only when the browser closed it (Escape, or its page was hidden). The event comes a moment late, so without
      // these checks a dialog that made way for the next one would close that one too.
      onClose={() => open && !ref.current?.open && onClose()}
      // A click on the dialog element itself is a click on the backdrop
      onClick={(e) => e.target === ref.current && onClose()}
      className="kit-dialog"
    >
      {open && (
        <div className={`flex max-h-[min(720px,calc(100svh-2rem))] w-[calc(100vw-2rem)] flex-col rounded-2xl bg-surface text-fg shadow-[0_24px_64px_-16px_rgb(0_0_0/0.35)] ${wide ? "max-w-2xl" : "max-w-md"}`}>
          <div className="flex items-start justify-between gap-4 px-6 pt-5">
            <div className="min-w-0 pt-0.5">
              <h2 id={`${id}-t`} className="text-[17px] font-semibold leading-snug">
                {title}
              </h2>
              {description && (
                <div id={`${id}-d`} className="mt-1.5 text-[14px] leading-relaxed text-muted">
                  {description}
                </div>
              )}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className={`${button("quiet", "icon")} -mr-2`}>
              <Icon name="close" />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto px-6 pb-6 pt-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export type Confirm = { title: string; body?: React.ReactNode; /** The button that does it */ label: string; /** The button that doesn't */ cancel?: string };

/** "Are you sure?" with a clear title, what will happen, and a button that says what it does */
export function ConfirmModal({
  open,
  onClose,
  confirm,
  onConfirm,
  pending = false,
  error,
}: {
  open: boolean;
  onClose: () => void;
  confirm: Confirm;
  onConfirm: () => void;
  pending?: boolean;
  error?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title={confirm.title} description={confirm.body}>
      {error && (
        <div className="mb-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={onClose} data-autofocus>{confirm.cancel ?? "Cancel"}</Button>
        <Button variant="primary" onClick={onConfirm} pending={pending}>
          {confirm.label}
        </Button>
      </div>
    </Modal>
  );
}

/** A button that runs a server action, asking first when `confirm` is given */
export function ActionButton({
  action,
  confirm,
  children,
  variant = "secondary",
  size = "sm",
  label,
  className,
}: {
  action: () => Promise<{ error?: string } | void | undefined>;
  confirm?: Confirm;
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** For icon-only buttons */
  label?: string;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const result = await reach(action);
      if (result?.error) setError(result.error);
      else setAsking(false);
    });
  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        aria-label={label}
        title={label}
        pending={pending && !asking}
        onClick={() => {
          setError("");
          if (confirm) setAsking(true);
          else run();
        }}
      >
        {children}
      </Button>
      {confirm && <ConfirmModal open={asking} onClose={() => setAsking(false)} confirm={confirm} onConfirm={run} pending={pending} error={error} />}
      {!confirm && error && <span role="alert" className="text-[13px] font-medium">{error}</span>}
    </>
  );
}
