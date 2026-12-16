"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Field, Notice, SubmitButton, TextLink } from "./fields";

export default function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const linkError = params.get("error");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (linkError || !token) {
    return (
      <div className="space-y-5">
        <Notice>This reset link is invalid or has expired.</Notice>
        <p className="text-sm text-fg/60">
          <TextLink href="/forgot-password">Request a new link</TextLink>
        </p>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-6">
        <Notice tone="success">Your password has been changed. You&apos;ve been logged out on other devices.</Notice>
        <Link
          href="/login"
          className="flex w-full items-center justify-center rounded-full bg-accent px-6 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-accent-soft"
        >
          Log in
        </Link>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== String(form.get("confirm") ?? "")) return setError("The two passwords don't match.");
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
    setPending(false);
    if (error) {
      setError(error.code === "INVALID_TOKEN" ? "This reset link is invalid or has expired. Request a new one." : error.message ?? "Something went wrong.");
      return;
    }
    setDone(true);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && <Notice>{error}</Notice>}
      <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="At least 8 characters" />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      <SubmitButton pending={pending}>Change password</SubmitButton>
    </form>
  );
}
