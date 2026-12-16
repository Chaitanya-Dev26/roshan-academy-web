import { useId } from "react";
import Link from "next/link";

export function Field({
  label,
  hint,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: React.ReactNode }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm text-fg/80">
        <label htmlFor={id}>{label}</label>
        {hint}
      </div>
      <input
        id={id}
        {...props}
        className="mt-2 block w-full rounded-xl border border-line bg-bg/70 px-4 py-3 text-[15px] text-fg outline-none transition-colors placeholder:text-muted/70 focus:border-accent-soft focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
      />
    </div>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-accent-soft disabled:cursor-wait disabled:opacity-70"
    >
      {pending && <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />}
      {children}
    </button>
  );
}

export function Notice({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-down/30 bg-down/10 text-[#ff8a9c]",
    success: "border-up/30 bg-up/10 text-[#5cf0b4]",
    info: "border-accent/30 bg-accent/10 text-[#a9bbff]",
  }[tone];
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles}`}>
      {children}
    </p>
  );
}

export function Divider({ label = "or" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
      <span className="h-px flex-1 bg-line" />
      {label}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-fg underline-offset-4 transition-colors hover:text-accent-soft hover:underline">
      {children}
    </Link>
  );
}

export function FormSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-5" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-20 rounded bg-white/5" />
          <div className="h-12 rounded-xl bg-white/[0.04]" />
        </div>
      ))}
      <div className="h-12 rounded-full bg-accent/30" />
    </div>
  );
}
