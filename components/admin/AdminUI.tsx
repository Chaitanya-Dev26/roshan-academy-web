import Link from "next/link";

/** Shared layout pieces for signed-in pages (server components). */

/** Width and padding for every page inside the app shell */
export const pageClass = "mx-auto w-full max-w-[1160px] px-5 py-8 md:px-8 lg:py-10";

export function PageHeader({
  title,
  eyebrow,
  subtitle,
  back,
  actions,
}: {
  title: string;
  /** Small line above the title, e.g. "Module 2" */
  eyebrow?: string;
  subtitle?: React.ReactNode;
  back?: { href: string; label: string };
  /** Buttons on the right of the title */
  actions?: React.ReactNode;
}) {
  return (
    <header className="border-b border-line pb-6">
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-fg">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5" aria-hidden>
            <path d="M10 3.5 5.5 8l4.5 4.5" />
          </svg>
          {back.label}
        </Link>
      )}
      <div className={`flex flex-wrap items-end justify-between gap-4 ${back ? "mt-4" : ""}`}>
        <div className="min-w-0">
          {eyebrow && <p className="mb-1.5 text-[13px] text-muted">{eyebrow}</p>}
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
          {subtitle && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-fg/60">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** A page with a header and content below. Used by most signed-in pages. */
export function AdminPage({
  children,
  ...header
}: React.ComponentProps<typeof PageHeader> & { children: React.ReactNode }) {
  return (
    <div className={pageClass}>
      <PageHeader {...header} />
      <div className="mt-8">{children}</div>
    </div>
  );
}

/** Bordered panel with an optional title bar */
export function Card({
  title,
  description,
  actions,
  children,
  className = "",
  flush = false,
}: {
  title?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** No padding around the body (for lists and tables) */
  flush?: boolean;
}) {
  return (
    <section className={`h-fit overflow-hidden rounded-lg border border-line bg-surface ${className}`}>
      {title && (
        <div className="flex min-h-[52px] items-center justify-between gap-4 border-b border-line px-5 py-2.5">
          <div className="min-w-0">
            <h2 className="text-sm font-medium">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

/** Section title above a list or table that sits outside a Card */
export function SectionTitle({ id, children, count, actions }: { id?: string; children: React.ReactNode; count?: number; actions?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <h2 id={id} className="text-sm font-medium">
        {children}
        {count !== undefined && (
          <>
            {" "}
            <span className="ml-1 font-normal text-muted">{count}</span>
          </>
        )}
      </h2>
      {actions}
    </div>
  );
}

/** Bordered list with hairline dividers */
export function List({ children, className = "", as: Tag = "ul" }: { children: React.ReactNode; className?: string; as?: "ul" | "ol" }) {
  return <Tag className={`divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface ${className}`}>{children}</Tag>;
}

/** One line of text shown when a list is empty */
export function EmptyRow({ children }: { children: React.ReactNode }) {
  return <li className="px-5 py-8 text-center text-sm text-muted">{children}</li>;
}

export type Tone = "up" | "down" | "accent" | "muted";

const dotTone: Record<Tone, string> = { up: "bg-up", down: "bg-down", accent: "bg-accent-soft", muted: "bg-muted/60" };
const textTone: Record<Tone, string> = { up: "text-fg/85", down: "text-[#ff8a9c]", accent: "text-fg/85", muted: "text-muted" };

/** Small dot + text status, e.g. "● Published" */
export function StatusDot({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs ${textTone[tone]}`}>
      <span className={`size-1.5 rounded-full ${dotTone[tone]}`} aria-hidden />
      {children}
    </span>
  );
}

export function PublishedBadge({ published }: { published: boolean }) {
  return <StatusDot tone={published ? "up" : "muted"}>{published ? "Published" : "Draft"}</StatusDot>;
}

export function PageSkeleton() {
  return (
    <div className={pageClass} aria-hidden>
      <div className="border-b border-line pb-6">
        <div className="h-7 w-56 max-w-full rounded-md bg-surface-2" />
        <div className="mt-3 h-4 w-80 max-w-full rounded bg-surface" />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="h-72 rounded-lg border border-line bg-surface" />
        <div className="h-72 rounded-lg border border-line bg-surface" />
      </div>
    </div>
  );
}

/** Up / down chevrons for reorder buttons */
export function MoveIcon({ dir }: { dir: "up" | "down" }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden>
      <path d={dir === "up" ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4"} />
    </svg>
  );
}

/** Row in an ordered admin outline (modules, lessons): number, title + meta, badges, actions */
export function OutlineRow({
  number,
  title,
  meta,
  badges,
  actions,
  badgesClass = "sm:w-24",
}: {
  number: string;
  title: React.ReactNode;
  meta?: React.ReactNode;
  badges?: React.ReactNode;
  actions: React.ReactNode;
  /** Fixed badge column width, so the buttons line up row to row */
  badgesClass?: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-5 py-3">
      <span className="w-7 shrink-0 font-mono text-xs tabular-nums text-muted">{number}</span>
      <div className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] sm:basis-0">
        <div className="truncate text-sm font-medium">{title}</div>
        {meta && <p className="mt-0.5 text-xs text-muted">{meta}</p>}
      </div>
      <div className="flex items-center gap-4 pl-10 sm:pl-0">
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${badgesClass}`}>{badges}</div>
        <div className="flex gap-1">{actions}</div>
      </div>
    </li>
  );
}
