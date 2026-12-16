"use client";

import { useId } from "react";

const input =
  "mt-2 block w-full rounded-xl border border-line bg-bg/70 px-4 py-3 text-[15px] text-fg outline-none transition-colors placeholder:text-muted/70 focus:border-accent-soft focus:ring-2 focus:ring-accent/25 disabled:opacity-60";

export function TextField({ label, hint, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm text-fg/80">
        {label}
      </label>
      <input id={id} {...props} aria-describedby={hint ? `${id}-hint` : undefined} className={input} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({ label, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm text-fg/80">
        {label}
      </label>
      <textarea id={id} rows={4} {...props} className={`${input} resize-y leading-relaxed`} />
    </div>
  );
}

export function Select({
  label,
  options,
  hint,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm text-fg/80">
        {label}
      </label>
      <select id={id} {...props} aria-describedby={hint ? `${id}-hint` : undefined} className={`${input} appearance-none`}>
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-tile">
            {o.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Checkbox({ label, hint, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input id={id} type="checkbox" {...props} className="mt-0.5 size-4 shrink-0 accent-[#2f5bff]" />
      <div>
        <label htmlFor={id} className="text-sm text-fg/90">
          {label}
        </label>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  pending,
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger"; size?: "sm" | "md"; pending?: boolean }) {
  const sizing = size === "sm" ? "min-w-9 px-3 py-1.5 text-xs" : "px-5 py-2.5 text-sm";
  const styles = {
    primary: "bg-accent text-white hover:bg-accent-soft",
    ghost: "border border-line text-fg/80 hover:bg-white/[0.05] hover:text-fg",
    danger: "border border-down/40 text-[#ff8a9c] hover:bg-down/10",
  }[variant];
  return (
    <button
      {...props}
      disabled={props.disabled || pending}
      className={`inline-flex items-center justify-center gap-2 rounded-full ${sizing} font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}
    >
      {pending && <span className="size-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />}
      {children}
    </button>
  );
}
