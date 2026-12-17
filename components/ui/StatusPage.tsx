import Link from "next/link";
import { brand } from "@/lib/content";
import { buttonClass } from "@/components/ui/styles";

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
        <Link href="/" className="inline-flex items-baseline gap-2.5">
          <span className="text-sm font-semibold tracking-[0.18em]">{brand.name}</span>
          <span className="text-[13px] text-muted">{brand.suffix}</span>
        </Link>
        <p className="mt-12 font-mono text-sm tabular-nums text-muted">{code}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em]">
          {title.pre} <span className="text-fg/45">{title.accent.replace(/\.$/, "")}</span>
        </h1>
        <p className="mt-3 text-sm text-fg/65">{body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </main>
  );
}

export const primaryBtn = buttonClass("primary", "lg");
export const secondaryBtn = buttonClass("ghost", "lg");
