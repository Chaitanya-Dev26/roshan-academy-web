"use client";

import { useSearchParams } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import Link from "next/link";
import { textLink } from "@/components/ui/styles";

/** "Log in" ↔ "Create an account" link that keeps ?next=, so switching forms still returns to e.g. checkout */
export default function AuthSwitchLink({
  href,
  children,
  className = textLink,
}: {
  href: "/login" | "/signup";
  children: React.ReactNode;
  className?: string;
}) {
  const raw = useSearchParams().get("next");
  const next = raw ? safeNext(raw) : null;
  return (
    <Link href={next ? `${href}?${new URLSearchParams({ next })}` : href} className={className}>
      {children}
    </Link>
  );
}
