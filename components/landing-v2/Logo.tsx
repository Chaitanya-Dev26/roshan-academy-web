import Link from "next/link";

/** The three-bar mark on its own */
export function LogoMark({ className = "text-accent" }: { className?: string }) {
  return (
    <svg aria-hidden width="26" height="26" viewBox="0 0 26 26" className={className}>
      <rect x="3" y="9" width="4" height="10" rx="1" fill="currentColor" opacity="0.45" />
      <rect x="11" y="5" width="4" height="14" rx="1" fill="currentColor" opacity="0.7" />
      <rect x="19" y="2" width="4" height="13" rx="1" fill="currentColor" />
      <path d="M5 7V5M13 3V2M21 18v4M5 21v2M13 21v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/** Mark + wordmark, linking home */
export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2" aria-label="Roshan Trading Academy, home">
      <LogoMark />
      <span className="v2-display text-[19px] font-semibold">Roshan</span>
    </Link>
  );
}
