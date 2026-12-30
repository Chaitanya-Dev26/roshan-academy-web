"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { btnPrimary, btnSecondary } from "@/components/landing-v2/ui";

/* Light-theme form pieces for the auth pages (design 3) */

const inputBase =
  "block h-12 w-full rounded-xl border bg-white px-4 text-[15px] text-fg outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-fg/35 disabled:opacity-60";
const inputIdle = "border-line-strong hover:border-fg/25 focus:border-accent focus:shadow-[0_0_0_4px_rgba(47,91,255,0.12)]";
const inputError = "border-down/60 focus:border-down focus:shadow-[0_0_0_4px_rgba(240,68,56,0.12)]";

export const authLink = "font-medium text-accent underline-offset-4 transition-colors hover:underline";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  /** Shown at the right of the label, e.g. a "Forgot password?" link */
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Button inside the right edge of the input */
  trailing?: React.ReactNode;
  /** Extra line under the input (after any error) */
  below?: React.ReactNode;
};

function ErrorIcon() {
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" fill="none" className="mt-px shrink-0">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 4.8v3.6M8 10.9v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Field({ label, hint, error, trailing, below, ...props }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3 text-[14px]">
        <label htmlFor={id} className="font-medium text-fg">
          {label}
        </label>
        {hint}
      </div>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...props}
          className={`${inputBase} ${error ? inputError : inputIdle} ${trailing ? "pr-12" : ""}`}
        />
        {trailing && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
      </div>
      {error && (
        <p id={errorId} className="mt-2 flex items-start gap-1.5 text-[13px] leading-snug text-[#d92d20]">
          <ErrorIcon />
          {error}
        </p>
      )}
      {below}
    </div>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.8 10S4.8 4.2 10 4.2 18.2 10 18.2 10 15.2 15.8 10 15.8 1.8 10 1.8 10z" />
      <circle cx="10" cy="10" r="2.6" />
      {off && <path d="M3.5 3.5l13 13" />}
    </svg>
  );
}

/** Password input with a show/hide button and a Caps Lock warning */
export function PasswordField(props: Omit<FieldProps, "type" | "trailing">) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));
  return (
    <Field
      {...props}
      type={show ? "text" : "password"}
      onKeyDown={checkCaps}
      onKeyUp={checkCaps}
      onBlur={() => setCaps(false)}
      trailing={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <EyeIcon off={show} />
        </button>
      }
      below={
        <>
          {caps && <p className="mt-2 text-[13px] text-[#b54708]">Caps Lock is on</p>}
          {props.below}
        </>
      }
    />
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className={`${btnPrimary} w-full disabled:cursor-wait disabled:opacity-80`}>
      {pending && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />}
      {children}
    </button>
  );
}

export function Notice({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-down/20 bg-down/[0.06] text-[#b42318]",
    success: "border-up/25 bg-up/[0.07] text-[#067647]",
    info: "border-accent/20 bg-accent/[0.06] text-[#1d3fcc]",
  }[tone];
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-[14px] leading-relaxed ${styles}`}>
      {children}
    </p>
  );
}

export function Divider({ label = "or" }: { label?: string }) {
  return (
    <div className="flex items-center gap-4 text-[13px] text-muted">
      <span className="h-px flex-1 bg-line-strong" />
      {label}
      <span className="h-px flex-1 bg-line-strong" />
    </div>
  );
}

/** Fades the email form and says to use Google, while logging in with email is switched off (EMAIL_LOGIN) */
export function EmailFormCover({ on, children }: { on: boolean; children: React.ReactNode }) {
  if (!on) return children;
  return (
    <div className="relative">
      <div inert className="select-none opacity-35 blur-[1.5px]">
        {children}
      </div>
      <div className="absolute inset-0 grid cursor-not-allowed place-items-center rounded-xl bg-white/30 p-4">
        <div className="max-w-[300px] cursor-default rounded-2xl border border-line-strong bg-white px-6 py-5 text-center shadow-[0_12px_32px_-12px_rgba(0,0,0,0.18)]">
          <p className="text-[15px] font-semibold text-fg">Email login is coming soon</p>
          <p className="mt-1.5 text-balance text-[14px] leading-relaxed text-muted">Please use “Continue with Google” for now.</p>
        </div>
      </div>
    </div>
  );
}

export function FormSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="h-12 rounded-full bg-surface-2" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-20 rounded bg-surface-2" />
          <div className="h-12 rounded-xl bg-surface-2" />
        </div>
      ))}
      <div className="h-12 rounded-full bg-accent/25" />
    </div>
  );
}

/* ------------------------------------------------------------ password strength */

function strength(pw: string) {
  if (pw.length < 8) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 12 && kinds >= 3) return 3;
  if (pw.length >= 10 || kinds >= 3) return 2;
  return 1;
}

const strengthLook = [
  { label: "Too short", bar: "", text: "text-muted" },
  { label: "Weak", bar: "bg-[#f04438]", text: "text-[#d92d20]" },
  { label: "Okay", bar: "bg-[#f79009]", text: "text-[#b54708]" },
  { label: "Strong", bar: "bg-[#12b76a]", text: "text-[#067647]" },
];

/** Three bars that fill as the password gets stronger. Only "at least 8 characters" is required. */
export function PasswordStrength({ value }: { value: string }) {
  const score = strength(value);
  const look = strengthLook[score];
  const long = value.length >= 8;
  return (
    <div className="mt-3" aria-live="polite">
      <div className="flex gap-1.5">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${score >= n ? look.bar : "bg-fg/10"}`} />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[13px]">
        <span className={`flex items-center gap-1.5 ${long ? "text-[#067647]" : "text-muted"}`}>
          <Tick on={long} />
          At least 8 characters
        </span>
        {value && <span className={`font-medium ${look.text}`}>{look.label}</span>}
      </div>
    </div>
  );
}

export function Tick({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`grid size-4 place-items-center rounded-full transition-colors ${on ? "bg-[#12b76a] text-white" : "bg-fg/10 text-transparent"}`}>
      <svg width="9" height="9" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1.6 4.2l1.6 1.6L6.4 2.4" />
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------ headings and email screens */

/** Heading and intro at the top of an auth screen */
export function FormHead({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="v2-display text-[32px] font-semibold leading-[1.08] sm:text-[36px]">{title}</h1>
      {children && <p className="mt-3 text-[15px] leading-relaxed text-muted">{children}</p>}
    </div>
  );
}

function ArrowOut() {
  return (
    <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted">
      <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
    </svg>
  );
}

/** Shortcuts to the two inboxes most students use */
export function MailButtons() {
  const cls = `${btnSecondary} h-11 flex-1 whitespace-nowrap px-4 text-[14px]`;
  return (
    <div className="flex gap-3">
      <a href="https://mail.google.com/" target="_blank" rel="noopener noreferrer" className={cls}>
        <span>
          <span className="max-sm:hidden">Open </span>Gmail
        </span>
        <ArrowOut />
      </a>
      <a href="https://outlook.live.com/mail/" target="_blank" rel="noopener noreferrer" className={cls}>
        <span>
          <span className="max-sm:hidden">Open </span>Outlook
        </span>
        <ArrowOut />
      </a>
    </div>
  );
}

/** Seconds left before another email can be sent */
export function useCooldown(initial = 0) {
  const [wait, setWait] = useState(initial);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  return [wait, setWait] as const;
}

/** "Didn't get it? Resend" line with a countdown */
export function ResendLine({ wait, pending, onResend, label = "Didn't get it?" }: { wait: number; pending: boolean; onResend: () => void; label?: string }) {
  return (
    <p className="text-[14px] text-muted">
      {label}{" "}
      {wait > 0 ? (
        <span className="tabular-nums">Resend in {wait}s</span>
      ) : (
        <button type="button" onClick={onResend} disabled={pending} className={`${authLink} disabled:opacity-60`}>
          {pending ? "Sending…" : "Resend email"}
        </button>
      )}
    </p>
  );
}

export function BackToLogin({ href = "/login" }: { href?: string }) {
  return (
    <Link href={href} scroll={false} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-muted transition-colors hover:text-fg">
      <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 3.5L5.5 8l4.5 4.5" />
      </svg>
      Back to log in
    </Link>
  );
}
