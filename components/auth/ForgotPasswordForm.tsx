"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { BackToLogin, Field, FormHead, MailButtons, Notice, ResendLine, SubmitButton, useCooldown } from "./light/fields";

const COOLDOWN = 30;
const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** Forgot password, shown in place of the login form. `initialEmail` carries over what was typed there. */
export default function ForgotPasswordForm({ initialEmail = "", backHref = "/login" }: { initialEmail?: string; backHref?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [wait, setWait] = useCooldown();

  async function send(to: string) {
    setPending(true);
    setNotice(null);
    const { error } = await authClient.requestPasswordReset({ email: to, redirectTo: "/reset-password" });
    setPending(false);
    if (error) {
      setNotice(error.status === 429 ? "Too many requests. Please wait a minute and try again." : "Something went wrong. Please try again.");
      return;
    }
    // Same message whether or not the account exists, so emails can't be probed
    setSentTo(to);
    setWait(COOLDOWN);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const to = email.trim();
    if (!to) return setFieldError("Enter your email.");
    if (!looksLikeEmail(to)) return setFieldError("That doesn't look like an email address.");
    setFieldError(null);
    await send(to);
  }

  if (sentTo) {
    return (
      <div key="sent" className="auth-swap">
        <FormHead title="Check your inbox">
          If an account exists for <span className="font-medium text-fg">{sentTo}</span>, we&apos;ve sent a link to choose a new password. It
          expires in 1 hour.
        </FormHead>
        <div className="space-y-5">
          {notice && <Notice>{notice}</Notice>}
          <MailButtons />
          <ResendLine wait={wait} pending={pending} onResend={() => send(sentTo)} />
          <p className="rounded-xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
            Not there? Check your spam or promotions folder.
          </p>
        </div>
        <div className="mt-8 border-t border-line pt-6">
          <BackToLogin href={backHref} />
        </div>
      </div>
    );
  }

  return (
    <div key="form" className="auth-swap">
      <FormHead title="Forgot your password?">Enter the email you signed up with and we&apos;ll send you a link to choose a new one.</FormHead>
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
        <div className="pt-1">
          <SubmitButton pending={pending}>{pending ? "Sending…" : "Send reset link"}</SubmitButton>
        </div>
      </form>
      <div className="mt-8 border-t border-line pt-6">
        <BackToLogin href={backHref} />
      </div>
    </div>
  );
}
