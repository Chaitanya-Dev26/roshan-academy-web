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

/** Sans + italic-serif heading. aria-label keeps the space that the accessibility tree drops between the spans. */
export function AuthHeading({ pre, accent }: Title) {
  return (
    <h1 aria-label={`${pre} ${accent}`} className="text-[clamp(2.25rem,6vw,3rem)] font-semibold leading-[1] tracking-[-0.035em]">
      {pre} <span className="font-serif font-normal italic tracking-[-0.01em]">{accent}</span>
    </h1>
  );
}

/** Full-screen auth layout: brand grid background, centred card. */
export default function AuthShell({ title, subtitle, children, footer }: Props) {
  return (
    <div className="relative min-h-svh overflow-hidden">
      <GlowGrid cell={84} radius={260} pulse={false} />
      <header className="relative z-10 mx-auto flex max-w-[1600px] items-center justify-between px-5 py-6 md:px-10">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-lg font-semibold tracking-[0.2em]">{brand.name}</span>
          <span className="hidden font-serif text-base italic text-muted sm:inline">{brand.suffix}</span>
        </Link>
        <Link href="/" className="text-sm text-fg/60 transition-colors hover:text-fg">
          ← Back to site
        </Link>
      </header>
      <main className="relative z-10 flex min-h-[calc(100svh-88px)] items-center justify-center px-5 pb-16 pt-4">
        <div className="w-full max-w-[420px]">
          {isTitle(title) ? <AuthHeading {...title} /> : title}
          {subtitle && <p className="mt-3 text-[15px] leading-relaxed text-fg/60">{subtitle}</p>}
          <div className="mt-8 rounded-2xl border border-line bg-tile/80 p-6 backdrop-blur-md md:p-7">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-fg/60">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
