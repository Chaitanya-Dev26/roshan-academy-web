import Link from "next/link";
import { buttonClass, type ButtonVariant } from "@/components/ui/styles";

/** Large rectangular call-to-action; the arrow nudges right on hover. */
export default function CtaLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  variant?: ButtonVariant;
  className?: string;
}) {
  return (
    <Link href={href} className={`group ${buttonClass(variant, "xl")} ${className}`}>
      {children}
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden>
        <path d="M3 8h9.5M8.5 4l4 4-4 4" />
      </svg>
    </Link>
  );
}
