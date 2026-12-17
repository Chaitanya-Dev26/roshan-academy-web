import { useId } from "react";
import Link from "next/link";
import { buttonClass, inputClass, labelClass, textLink } from "@/components/ui/styles";

export function Field({
  label,
  hint,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: React.ReactNode }) {
  const id = useId();
  return (
    <div>
      <div className={`flex items-baseline justify-between ${labelClass}`}>
        <label htmlFor={id}>{label}</label>
        {hint}
      </div>
      <input
        id={id}
        {...props}
        className={`mt-1.5 h-10 ${inputClass}`}
      />
    </div>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${buttonClass("primary", "lg")} w-full disabled:cursor-wait`}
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
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-md border px-3.5 py-2.5 text-sm leading-relaxed ${styles}`}>
      {children}
    </p>
  );
}

export function Divider({ label = "or" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-line" />
      {label}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={textLink}>
      {children}
    </Link>
  );
}

export function FormSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-5" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-20 rounded bg-surface-2" />
          <div className="h-10 rounded-md bg-surface-2" />
        </div>
      ))}
      <div className="h-10 rounded-md bg-accent/30" />
    </div>
  );
}
