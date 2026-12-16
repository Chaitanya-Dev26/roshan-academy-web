import Link from "next/link";

/** Shared layout pieces for admin pages (server components). */

export function AdminPage({
  title,
  eyebrow,
  subtitle,
  back,
  children,
}: {
  /** Either a styled "pre accent." heading, or plain text (e.g. a lesson title) */
  title: { pre: string; accent: string } | string;
  eyebrow?: string;
  subtitle?: string;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const label = typeof title === "string" ? title : `${title.pre} ${title.accent}`;
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:px-10 md:py-16">
      {back && (
        <Link href={back.href} className="text-sm text-muted transition-colors hover:text-fg">
          ← {back.label}
        </Link>
      )}
      {eyebrow && <p className={`${back ? "mt-6" : ""} font-mono text-[11px] uppercase tracking-[0.2em] text-muted`}>{eyebrow}</p>}
      <h1
        aria-label={label}
        className={`${back && !eyebrow ? "mt-4" : eyebrow ? "mt-2" : ""} text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.04em]`}
      >
        {typeof title === "string" ? (
          title
        ) : (
          <>
            {title.pre} <span className="font-serif font-normal italic">{title.accent}</span>
          </>
        )}
      </h1>
      {subtitle && <p className="mt-3 max-w-2xl text-fg/60">{subtitle}</p>}
      <div className="mt-10">{children}</div>
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`h-fit rounded-2xl border border-line bg-white/[0.015] p-6 ${className}`}>
      {title && <h2 className="mb-5 text-lg font-medium">{title}</h2>}
      {children}
    </section>
  );
}

export function PublishedBadge({ published }: { published: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.15em] ${
        published ? "border-up/40 text-up" : "border-line text-muted"
      }`}
    >
      {published ? "Published" : "Draft"}
    </span>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:px-10 md:py-16" aria-hidden>
      <div className="h-12 w-72 max-w-full rounded-lg bg-white/[0.05]" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="h-80 rounded-2xl border border-line bg-white/[0.015]" />
        <div className="h-80 rounded-2xl border border-line bg-white/[0.015]" />
      </div>
    </div>
  );
}
