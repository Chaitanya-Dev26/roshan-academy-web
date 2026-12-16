"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";
import { Divider, Field, Notice, SubmitButton, TextLink } from "./fields";
import GoogleButton from "./GoogleButton";

export default function LoginForm({ google }: { google: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(
    params.get("error") === "google" ? "Google sign-in didn't complete. Please try again." : null,
  );
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setPending(true);
    setError(null);

    const { error } = await authClient.signIn.email({ email, password });
    if (error) {
      setPending(false);
      if (error.code === "EMAIL_NOT_VERIFIED") {
        const q = new URLSearchParams({ email, unverified: "1", next });
        router.push(`/verify-email?${q}`);
        return;
      }
      if (error.status === 429) return setError("Too many attempts. Please wait a minute and try again.");
      if (error.code === "INVALID_EMAIL_OR_PASSWORD") return setError("Incorrect email or password.");
      return setError(error.message ?? "Something went wrong. Please try again.");
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {error && <Notice>{error}</Notice>}
      <form onSubmit={onSubmit} className="space-y-5">
        <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          hint={
            <span className="text-xs">
              <TextLink href="/forgot-password">Forgot password?</TextLink>
            </span>
          }
        />
        <SubmitButton pending={pending}>Log in</SubmitButton>
      </form>
      {google && (
        <>
          <Divider />
          <GoogleButton next={next} />
        </>
      )}
    </div>
  );
}
