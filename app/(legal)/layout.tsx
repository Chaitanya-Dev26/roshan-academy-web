import Link from "next/link";
import Footer from "@/components/sections/Footer";
import { brand } from "@/lib/content";

/** Terms, privacy, refunds and contact: simple reading layout with the site footer */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-svh">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-5 md:px-10">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="text-base font-semibold tracking-[0.2em]">{brand.name}</span>
            <span className="hidden font-serif italic text-muted sm:inline">{brand.suffix}</span>
          </Link>
          <Link href="/" className="text-sm text-fg/60 transition-colors hover:text-fg">
            ← Back to site
          </Link>
        </div>
      </header>
      <main>{children}</main>
      <Footer />
    </div>
  );
}
