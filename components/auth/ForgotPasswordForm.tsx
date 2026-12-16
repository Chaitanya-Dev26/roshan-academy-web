"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Field, Notice, SubmitButton } from "./fields";

export default function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setPending(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setPending(false);
    if (error) {
      setError(error.status === 429 ? "Too many requests. Please wait a minute and try again." : "Something went wrong. Please try again.");
      return;
    }
    // Same message whether or not the account exists, so emails can't be probed
    setDone(true);
  }

  if (done) {
    return <Notice tone="success">If an account exists for that email, a reset link is on its way. It expires in 1 hour.</Notice>;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && <Notice>{error}</Notice>}
      <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      <SubmitButton pending={pending}>Send reset link</SubmitButton>
    </form>
  );
}
