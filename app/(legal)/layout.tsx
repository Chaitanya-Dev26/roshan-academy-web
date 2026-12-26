import Link from "next/link";
import SiteFooter from "@/components/landing-v2/SiteFooter";
import { brand } from "@/lib/content";

/** Terms, privacy, refunds and contact: simple reading layout with the site footer */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-svh">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-5 md:px-10">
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
        </div>
      </header>
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
