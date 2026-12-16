import Link from "next/link";
import { brand } from "@/lib/content";

/** Centred full-screen message for 404 and error pages */
export function StatusPage({
  code,
  title,
  body,
  children,
}: {
  code: string;
  title: { pre: string; accent: string };
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="grid min-h-svh place-items-center px-5 py-16">
      <div className="max-w-md text-center">
        <Link href="/" className="inline-flex items-baseline gap-2">
          <span className="text-base font-semibold tracking-[0.2em]">{brand.name}</span>
          <span className="font-serif italic text-muted">{brand.suffix}</span>
        </Link>
        <p className="mt-12 font-mono text-xs uppercase tracking-[0.25em] text-muted">{code}</p>
        <h1 aria-label={`${title.pre} ${title.accent}`} className="mt-3 text-[clamp(2.25rem,6vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.04em]">
          {title.pre} <span className="font-serif font-normal italic">{title.accent}</span>
        </h1>
        <p className="mt-4 text-fg/65">{body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </main>
  );
}

export const primaryBtn = "rounded-full bg-accent px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-accent-soft";
export const secondaryBtn = "rounded-full border border-line px-6 py-3 text-sm transition-colors hover:border-fg/40";
