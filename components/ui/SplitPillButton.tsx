import Link from "next/link";

type Props = {
  href: string;
  label: string;
  variant?: "accent" | "light";
  className?: string;
};

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden>
      <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Pill + detached arrow circle (InvestUp-style CTA). */
export default function SplitPillButton({ href, label, variant = "accent", className = "" }: Props) {
  const tone =
    variant === "accent"
      ? "bg-accent text-white group-hover:bg-accent-soft"
      : "bg-fg text-bg group-hover:bg-white";

  return (
    <Link href={href} className={`group inline-flex items-center ${className}`}>
      <span className={`rounded-full px-7 py-4 text-[15px] font-medium transition-colors duration-300 ${tone}`}>
        {label}
      </span>
      <span
        className={`-ml-1 grid size-[54px] place-items-center overflow-hidden rounded-full transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:ml-1 group-hover:rotate-45 ${tone}`}
      >
        <Arrow />
      </span>
    </Link>
  );
}
