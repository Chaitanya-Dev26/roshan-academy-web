"use client";

import { useId } from "react";
import { buttonClass, inputClass, labelClass, type ButtonVariant } from "@/components/ui/styles";

const input = `mt-1.5 ${inputClass}`;

export function TextField({ label, hint, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input id={id} {...props} aria-describedby={hint ? `${id}-hint` : undefined} className={input} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-muted">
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
      <label htmlFor={id} className={labelClass}>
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
      <label htmlFor={id} className={labelClass}>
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
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-muted">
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
        <label htmlFor={id} className={labelClass}>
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
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "sm" | "md" | "lg"; pending?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || pending}
      className={`${buttonClass(variant, size)} ${className}`}
    >
      {pending && <span className="size-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />}
      {children}
    </button>
  );
}
