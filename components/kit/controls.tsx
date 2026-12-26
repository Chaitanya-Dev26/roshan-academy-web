"use client";

import { useId } from "react";
import { button, field, label as labelClass, type ButtonSize, type ButtonVariant } from "./styles";

/** Form controls for the signed-in areas */

export function Spinner({ className = "size-3.5" }: { className?: string }) {
  return <span className={`shrink-0 animate-spin rounded-full border-2 border-current/25 border-t-current ${className}`} aria-hidden />;
}

export function Button({
  variant = "secondary",
  size = "md",
  pending,
  children,
  className = "",
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize; pending?: boolean }) {
  return (
    <button {...props} type={type} disabled={props.disabled || pending} className={`${button(variant, size)} ${className}`}>
      {pending && <Spinner />}
      {children}
    </button>
  );
}

function Hint({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1.5 text-[13px] leading-relaxed text-muted">
      {children}
    </p>
  );
}

export function TextField({ label, hint, className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input id={id} {...props} aria-describedby={hint ? `${id}-h` : undefined} className={`${field} mt-1.5 h-10`} />
      {hint && <Hint id={`${id}-h`}>{hint}</Hint>}
    </div>
  );
}

export function TextArea({ label, hint, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <textarea id={id} rows={4} {...props} aria-describedby={hint ? `${id}-h` : undefined} className={`${field} mt-1.5 resize-y py-2 leading-relaxed`} />
      {hint && <Hint id={`${id}-h`}>{hint}</Hint>}
    </div>
  );
}

export function Select({
  label,
  options,
  hint,
  className = "",
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative mt-1.5">
        <select id={id} {...props} aria-describedby={hint ? `${id}-h` : undefined} className={`${field} h-10 cursor-pointer appearance-none pr-9`}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden>
          <path d="m4 6 4 4 4-4" />
        </svg>
      </div>
      {hint && <Hint id={`${id}-h`}>{hint}</Hint>}
    </div>
  );
}

/** The on/off control itself. A real checkbox underneath, so it works in forms and with a keyboard. */
export function Switch(props: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <span className="relative inline-flex shrink-0">
      <input
        {...props}
        type="checkbox"
        role="switch"
        className="peer h-6 w-10 cursor-pointer appearance-none rounded-full border border-[#8a8a8a] bg-surface transition-colors checked:border-fg checked:bg-fg disabled:cursor-not-allowed disabled:opacity-50"
      />
      <span className="pointer-events-none absolute left-1 top-1 size-4 rounded-full bg-[#767676] transition-[translate,background-color] duration-200 peer-checked:translate-x-4 peer-checked:bg-white" aria-hidden />
    </span>
  );
}

/** A labelled switch for forms */
export function SwitchField({ label, hint, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className={`${labelClass} cursor-pointer`}>
          {label}
        </label>
        {hint && (
          <p id={`${id}-h`} className="mt-0.5 text-[13px] leading-relaxed text-muted">
            {hint}
          </p>
        )}
      </div>
      <Switch id={id} aria-describedby={hint ? `${id}-h` : undefined} {...props} />
    </div>
  );
}
