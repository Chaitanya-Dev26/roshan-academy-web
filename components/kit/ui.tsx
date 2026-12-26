import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { button, card, h1, h2 } from "./styles";

/** Layout and display pieces for the signed-in areas. No hooks, so server and client components can use them. */

/* ------------------------------------------------------------------ page */

/** Width and padding for a page inside the shell */
export const pageClass = "mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8";

export function PageHead({
  title,
  subtitle,
  back,
  actions,
  status,
}: {
  title: string;
  subtitle?: React.ReactNode;
  back?: { href: string; label: string };
  /** Buttons on the right */
  actions?: React.ReactNode;
  /** Beside the title, e.g. "Live" */
  status?: React.ReactNode;
}) {
  return (
    <header className="mb-6">
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 rounded text-[13px] text-muted transition-colors hover:text-fg">
          <Icon name="left" className="size-3.5" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className={`${h1} break-words`}>{title}</h1>
            {status}
          </div>
          {subtitle && <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** A page with a heading. Used by almost every signed-in page. */
export function Page({ children, ...head }: React.ComponentProps<typeof PageHead> & { children: React.ReactNode }) {
  return (
    <div className={pageClass}>
      <PageHead {...head} />
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ cards */

export function Card({
  id,
  title,
  description,
  actions,
  children,
  flush = false,
  className = "",
}: {
  /** Names the section for screen readers; needed when there's a title */
  id?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** No padding around the body (lists and tables) */
  flush?: boolean;
  className?: string;
}) {
  return (
    <section aria-labelledby={title && id ? id : undefined} className={`${card} min-w-0 overflow-hidden ${className}`}>
      {title && (
        <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-5 ${flush ? "pb-4" : ""}`}>
          <div className="min-w-0">
            <h2 id={id} className={h2}>
              {title}
            </h2>
            {description && <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={flush ? (title ? "border-t border-line" : "") : "p-5"}>{children}</div>
    </section>
  );
}

/** Text link on the right of a card's title */
export function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 rounded text-[13px] font-medium text-muted transition-colors hover:text-fg">
      {children} <Icon name="right" className="size-3" stroke={1.6} />
    </Link>
  );
}

/** What to show when there is nothing yet: says what will be here and, when it helps, the next step */
export function Empty({ icon, title, children, action }: { icon?: IconName; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && (
        <span className="mb-4 grid size-11 place-items-center rounded-full border border-line-strong text-fg/70">
          <Icon name={icon} className="size-5" />
        </span>
      )}
      <p className="text-[15px] font-medium">{title}</p>
      {children && <p className="mt-1 max-w-sm text-[14px] leading-relaxed text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ numbers */

export type Stat = { label: string; value: string; detail?: React.ReactNode; href?: string };

/** A strip of numbers: one card, split by hairlines */
export function Stats({ items, className = "" }: { items: Stat[]; className?: string }) {
  return (
    <dl className={`${card} grid gap-px overflow-hidden bg-line ${items.length === 3 ? "sm:grid-cols-3" : "grid-cols-2 xl:grid-cols-4"} ${className}`}>
      {items.map((s) => (
        <div key={s.label} className={`relative bg-surface px-4 py-4 sm:px-5 ${s.href ? "transition-colors hover:bg-surface-2/60" : ""}`}>
          <dt className="text-[13px] text-muted">
            {s.href ? (
              <Link href={s.href} className="after:absolute after:inset-0">
                {s.label}
              </Link>
            ) : (
              s.label
            )}
          </dt>
          <dd className="v2-display mt-1 text-[23px] font-semibold leading-tight sm:text-[26px]">{s.value}</dd>
          {s.detail && <dd className="mt-1 text-[13px] text-muted">{s.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Thin progress bar. `value` is 0 to 1. */
export function Meter({ value, label, className = "h-1.5", dark = false }: { value: number; label?: string; className?: string; dark?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <span
      {...(label ? { role: "progressbar", "aria-label": label, "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 } : { "aria-hidden": true })}
      className={`block overflow-hidden rounded-full ${dark ? "bg-white/20" : "bg-[#e4e4e4]"} ${className}`}
    >
      <span className={`dash-fill block h-full rounded-full ${dark ? "bg-white" : "bg-fg"}`} style={{ width: `${pct}%` }} />
    </span>
  );
}

/* ------------------------------------------------------------------ status */

export type StatusState = "on" | "half" | "off" | "alert";

/** State by shape, not colour: filled = on, half = under way, hollow = off, "!" = needs you */
export function StatusMark({ state, className = "size-2.5" }: { state: StatusState; className?: string }) {
  if (state === "alert") {
    return (
      <svg viewBox="0 0 14 14" className="size-3.5 shrink-0" aria-hidden>
        <circle cx="7" cy="7" r="7" fill="currentColor" />
        <path d="M7 3.4v4.2M7 10.2v.1" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 10 10" className={`shrink-0 ${className}`} aria-hidden>
      <circle cx="5" cy="5" r="4.1" fill={state === "on" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" />
      {state === "half" && <path d="M5 .9a4.1 4.1 0 0 0 0 8.2Z" fill="currentColor" />}
    </svg>
  );
}

export function Status({ state, children, className = "" }: { state: StatusState; children: React.ReactNode; className?: string }) {
  const tone = state === "off" ? "text-muted" : state === "alert" ? "font-medium text-fg" : "text-fg";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] ${tone} ${className}`}>
      <StatusMark state={state} />
      {children}
    </span>
  );
}

/** Small outlined word, e.g. "Admin", "Free preview" */
export function Tag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md border border-line-strong px-1.5 text-[12px] font-normal leading-5 text-fg/75">{children}</span>;
}

/** A message after an action, or about the page. Errors are solid black so they can't be missed. */
export function Notice({ tone = "info", children, action }: { tone?: "error" | "success" | "info"; children: React.ReactNode; action?: React.ReactNode }) {
  const error = tone === "error";
  return (
    <div
      role={error ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-[14px] leading-relaxed ${error ? "on-dark border-fg bg-fg text-white" : "border-line-strong bg-surface-2 text-fg"}`}
    >
      <span className={`mt-[3px] ${error ? "text-white" : ""}`}>
        {tone === "success" ? (
          <Icon name="check" stroke={1.9} />
        ) : (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="size-4" aria-hidden>
            <circle cx="8" cy="8" r="6.2" />
            <path d={error ? "M8 4.8v3.9M8 11.1v.1" : "M8 7.4v3.8M8 4.9v.1"} />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ people */

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("") || "?"
  );
}

export function Person({ name, image, className = "size-9 text-[12px]" }: { name: string; image?: string | null; className?: string }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#e9e9e9] font-semibold text-fg/80 ${className}`}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatar from Google; tiny, no optimisation needed
        <img src={image} alt="" className="mono-img size-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ filters */

/** A row of filters kept in the address, so a filtered list can be bookmarked and the back button works */
export function FilterTabs({ label, items }: { label: string; items: { href: string; label: string; count?: number; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="scroll-quiet -mx-1 flex gap-1 overflow-x-auto px-1 py-1">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          scroll={false}
          aria-current={t.active ? "page" : undefined}
          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors ${t.active ? "bg-fg text-white" : "text-fg/70 hover:bg-[#ededed] hover:text-fg"}`}
        >
          {t.label}
          {t.count !== undefined && <span className={t.active ? "text-white/70" : "text-muted"}>{t.count.toLocaleString("en-IN")}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Parts of one page, each with its own address */
export function PageTabs({ label, items }: { label: string; items: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="mb-6 flex gap-6 border-b border-line">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`-mb-px inline-flex h-10 items-center border-b-2 text-[14px] transition-colors ${t.active ? "border-fg font-semibold" : "border-transparent font-medium text-muted hover:text-fg"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const off = "pointer-events-none opacity-40";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t border-line px-5 py-3">
      <p className="text-[13px] text-muted">
        Page {page} of {pages}
      </p>
      <div className="flex gap-2">
        <Link href={href(page - 1)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined} className={`${button("secondary", "sm")} ${page <= 1 ? off : ""}`}>
          Previous
        </Link>
        <Link href={href(page + 1)} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined} className={`${button("secondary", "sm")} ${page >= pages ? off : ""}`}>
          Next
        </Link>
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------ loading */

export const Bone = ({ className }: { className: string }) => <div className={`rounded-lg bg-[#ececec] ${className}`} />;

/** Grey outline of a page while its data loads */
export function PageSkeleton({ aside = false }: { aside?: boolean }) {
  return (
    <div className={`${pageClass} animate-pulse`} aria-hidden>
      <Bone className="h-8 w-52 max-w-full" />
      <Bone className="mt-3 h-4 w-80 max-w-full" />
      <div className={`mt-8 grid gap-6 ${aside ? "xl:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
        <div className={`${card} h-80`} />
        {aside && <div className={`${card} h-80`} />}
      </div>
    </div>
  );
}
