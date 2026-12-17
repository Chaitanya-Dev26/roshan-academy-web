import Link from "next/link";
import GlowGrid from "@/components/ui/GlowGrid";
import { brand } from "@/lib/content";

type Title = { pre: string; accent: string };

type Props = {
  /** Heading words, or a custom heading element (e.g. one that changes with URL state) */
  title: Title | React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

function isTitle(t: Props["title"]): t is Title {
  return typeof t === "object" && t !== null && "pre" in t && "accent" in t;
}

/** One sentence, the last words in grey for emphasis (no font switch). Trailing full stops are dropped. */
export function AuthHeading({ pre, accent }: Title) {
  const end = accent.replace(/\.$/, "");
  return (
    <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em]">
      {pre} <span className="text-fg/45">{end}</span>
    </h1>
  );
}

/** Full-screen auth layout: the site's faint grid behind a solid, centred panel. */
export default function AuthShell({ title, subtitle, children, footer }: Props) {
  return (
    <div className="relative min-h-svh overflow-hidden">
      <GlowGrid cell={84} radius={260} pulse={false} />
      <header className="relative z-10 mx-auto flex max-w-[1600px] items-center justify-between px-5 py-6 md:px-10">
        <Link href="/" className="flex items-baseline gap-2.5">
          <span className="text-sm font-semibold tracking-[0.18em]">{brand.name}</span>
          <span className="hidden text-[13px] text-muted sm:inline">{brand.suffix}</span>
        </Link>
        <Link href="/" className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-fg">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5" aria-hidden>
            <path d="M10 3.5 5.5 8l4.5 4.5" />
          </svg>
          Back to site
        </Link>
      </header>
      <main className="relative z-10 flex min-h-[calc(100svh-88px)] items-center justify-center px-5 pb-16 pt-4">
        <div className="w-full max-w-[400px]">
          {isTitle(title) ? <AuthHeading {...title} /> : title}
          {subtitle && <p className="mt-2 text-sm leading-relaxed text-fg/60">{subtitle}</p>}
          <div className="mt-7 rounded-lg border border-line-strong bg-surface p-6">{children}</div>
          {footer && <div className="mt-5 text-center text-sm text-fg/60">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
