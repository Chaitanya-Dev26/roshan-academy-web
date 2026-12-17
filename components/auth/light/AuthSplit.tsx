import Link from "next/link";
import Logo from "@/components/landing-v2/Logo";
import { mona } from "@/components/landing-v2/fonts";
import { footer as siteFooter } from "@/lib/content";
import "@/app/theme-light.css";

type Props = {
  /** Leave out when the content draws its own heading (e.g. one that changes with state) */
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Top-right of the form side, e.g. "New here? Create an account" */
  topRight?: React.ReactNode;
  /** Panel on the right (wide screens only), filling a rounded frame. Without it the form sits in a centred card. */
  panel?: React.ReactNode;
  children: React.ReactNode;
};

/** Light auth layout (design 3): form on the left, a picture panel on the right */
export default function AuthSplit({ title, subtitle, topRight, panel, children }: Props) {
  const form = (
    <>
      {title && <h1 className="v2-display mb-3 text-[32px] font-semibold leading-[1.08] sm:text-[36px]">{title}</h1>}
      {subtitle && <p className="text-[15px] leading-relaxed text-muted">{subtitle}</p>}
      <div className={title || subtitle ? "mt-8" : ""}>{children}</div>
    </>
  );

  return (
    <div className={`theme-light ${mona.variable} min-h-svh`}>
      <div className={`grid min-h-svh ${panel ? "bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]" : ""}`}>
        <div className="flex min-h-svh flex-col px-5 md:px-10">
          <header className="flex h-[76px] shrink-0 items-center justify-between gap-4">
            <Logo />
            {topRight && <div className="text-right text-[14px] text-muted">{topRight}</div>}
          </header>

          <main className="flex flex-1 items-start justify-center pb-10 pt-[6vh] sm:items-center sm:py-10">
            {panel ? (
              <div className="w-full max-w-[400px]">{form}</div>
            ) : (
              <div className="w-full max-w-[460px] rounded-[28px] border border-line bg-white p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_48px_-32px_rgba(16,24,40,0.25)] sm:p-10">
                {form}
              </div>
            )}
          </main>

          <footer className="flex h-16 shrink-0 items-center justify-between gap-4 text-[12.5px] text-muted">
            <span>© {siteFooter.year} Roshan Trading Academy</span>
            <span className="flex gap-4">
              <Link href="/terms" className="transition-colors hover:text-fg">
                Terms
              </Link>
              <Link href="/privacy" className="transition-colors hover:text-fg">
                Privacy
              </Link>
            </span>
          </footer>
        </div>

        {panel && (
          <aside className="hidden p-3 lg:block">
            <div className="sticky top-3 h-[calc(100svh-24px)] min-h-[640px] overflow-hidden rounded-[28px]">
              {panel}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
