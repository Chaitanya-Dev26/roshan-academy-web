"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";
import { Field, Notice, SubmitButton } from "./fields";

const COOLDOWN = 30;

/** Handles every state of email verification: sent, not yet verified, verified, and expired/invalid links. */
export default function VerifyEmail() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const error = params.get("error");
  const verified = params.get("verified") === "1" && !error;
  const unverified = params.get("unverified") === "1";
  const initialEmail = params.get("email") ?? "";

  const [email, setEmail] = useState(initialEmail);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  if (verified) {
    return (
      <div className="space-y-6">
        <Notice tone="success">Your email is verified and you&apos;re signed in.</Notice>
        <Link
          href={next}
          className="flex w-full items-center justify-center rounded-full bg-accent px-6 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-accent-soft"
        >
          Continue ↗
        </Link>
      </div>
    );
  }

  async function resend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email || wait > 0) return;
    setPending(true);
    setMessage(null);
    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: `/verify-email?${new URLSearchParams({ verified: "1", next })}`,
    });
    setPending(false);
    if (error) {
      setMessage(error.status === 429 ? "Please wait a minute before asking for another link." : "We couldn't send the email. Please try again.");
      return;
    }
    setSent(true);
    setWait(COOLDOWN);
  }

  const intro = error
    ? error === "TOKEN_EXPIRED"
      ? "That verification link has expired. Send yourself a new one below."
      : "That verification link isn't valid any more. Send yourself a new one below."
    : unverified
      ? "Please verify your email before logging in. We can send you a new link."
      : initialEmail
        ? <>We sent a verification link to <span className="text-fg">{initialEmail}</span>. Click it to activate your account. Check spam if you don&apos;t see it.</>
        : "Enter your email and we'll send you a verification link.";

  return (
    <div className="space-y-6">
      {error ? <Notice>{intro}</Notice> : <p className="text-[15px] leading-relaxed text-fg/70">{intro}</p>}
      {sent && <Notice tone="success">New link sent. It expires in 1 hour.</Notice>}
      {message && <Notice>{message}</Notice>}
      <form onSubmit={resend} className="space-y-5">
        {(!initialEmail || error) && (
          <Field label="Email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        )}
        <SubmitButton pending={pending}>{wait > 0 ? `Resend in ${wait}s` : sent || initialEmail ? "Resend link" : "Send link"}</SubmitButton>
      </form>
    </div>
  );
}
