"use client";

import { useSearchParams } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { TextLink } from "./fields";

/** "Log in" ↔ "Create an account" link that keeps ?next=, so switching forms still returns to e.g. checkout */
export default function AuthSwitchLink({ href, children }: { href: "/login" | "/signup"; children: React.ReactNode }) {
  const raw = useSearchParams().get("next");
  const next = raw ? safeNext(raw) : null;
  return <TextLink href={next ? `${href}?${new URLSearchParams({ next })}` : href}>{children}</TextLink>;
}
