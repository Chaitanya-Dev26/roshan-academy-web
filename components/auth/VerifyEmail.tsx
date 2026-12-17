"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";
import { btnPrimary } from "@/components/landing-v2/ui";
import { BackToLogin, FormHead, Field, MailButtons, Notice, ResendLine, SubmitButton, authLink, useCooldown } from "./light/fields";

const COOLDOWN = 30;
const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** Every state of email verification: link sent, not yet verified, verified, and expired or invalid links. */
export default function VerifyEmail() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const error = params.get("error");
  const verified = params.get("verified") === "1" && !error;
  const unverified = params.get("unverified") === "1";
  const initialEmail = params.get("email") ?? "";

  // Straight after sign-up the email has already been sent, so start on the inbox view
  const justSignedUp = Boolean(initialEmail) && !error && !unverified;
  const [sentTo, setSentTo] = useState<string | null>(justSignedUp ? initialEmail : null);
  const [email, setEmail] = useState(initialEmail);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [wait, setWait] = useCooldown(justSignedUp ? COOLDOWN : 0);

  if (verified) {
    return (
      <div>
        <FormHead title="You're all set">
          Your email is verified and you&apos;re logged in.
        </FormHead>
        <Link href={next} className={`${btnPrimary} w-full`}>
          Continue
        </Link>
      </div>
    );
  }

  async function send(to: string) {
    setPending(true);
    setNotice(null);
    const { error } = await authClient.sendVerificationEmail({
      email: to,
      callbackURL: `/verify-email?${new URLSearchParams({ verified: "1", next })}`,
    });
    setPending(false);
    if (error) {
      setNotice(error.status === 429 ? "Please wait a minute before asking for another link." : "We couldn't send the email. Please try again.");
      return;
    }
    setSentTo(to);
    setWait(COOLDOWN);
  }

  if (sentTo) {
    return (
      <div>
        <FormHead title="Check your inbox">
          We sent a link to <span className="font-medium text-fg">{sentTo}</span>. Click it to activate your account.
        </FormHead>
        <div className="space-y-5">
          {notice && <Notice>{notice}</Notice>}
          <MailButtons />
          <ResendLine wait={wait} pending={pending} onResend={() => send(sentTo)} />
          <p className="rounded-xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
            Not there? Check your spam or promotions folder. The link expires in 1 hour.
          </p>
        </div>
        <p className="mt-8 border-t border-line pt-6 text-[14px] text-muted">
          Wrong email?{" "}
          <Link href="/signup" className={authLink}>
            Sign up again
          </Link>
        </p>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const to = email.trim();
    if (!to) return setFieldError("Enter your email.");
    if (!looksLikeEmail(to)) return setFieldError("That doesn't look like an email address.");
    setFieldError(null);
    await send(to);
  }

  const head = error ? (
    <FormHead title={error === "TOKEN_EXPIRED" ? "This link has expired" : "This link isn't valid"}>
      Verification links work once and expire after 1 hour. Send yourself a new one below.
    </FormHead>
  ) : unverified ? (
    <FormHead title="Verify your email first">
      You need to confirm your email before you can log in. We&apos;ll send you a fresh link.
    </FormHead>
  ) : (
    <FormHead title="Verify your email">
      Enter your email and we&apos;ll send you a verification link.
    </FormHead>
  );

  return (
    <div>
      {head}
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {notice && <Notice>{notice}</Notice>}
        <Field
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          error={fieldError}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldError) setFieldError(null);
          }}
        />
        <SubmitButton pending={pending}>{pending ? "Sending…" : "Send verification link"}</SubmitButton>
      </form>
      <div className="mt-8 border-t border-line pt-6">
        <BackToLogin />
      </div>
    </div>
  );
}
