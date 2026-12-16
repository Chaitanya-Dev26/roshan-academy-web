"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";
import { Divider, Field, Notice, SubmitButton } from "./fields";
import GoogleButton from "./GoogleButton";

export default function SignupForm({ google }: { google: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (password.length < 8) return setError("Password must be at least 8 characters.");

    setPending(true);
    setError(null);
    const { error } = await authClient.signUp.email({
      name,
      email,
      password,
      // Where the link in the verification email lands (signed in, thanks to autoSignInAfterVerification)
      callbackURL: `/verify-email?${new URLSearchParams({ verified: "1", next })}`,
    });
    if (error) {
      setPending(false);
      if (error.status === 429) return setError("Too many attempts. Please wait a minute and try again.");
      if (error.code?.startsWith("USER_ALREADY_EXISTS")) return setError("An account with this email already exists. Try logging in.");
      if (error.code === "PASSWORD_TOO_SHORT") return setError("Password must be at least 8 characters.");
      return setError(error.message ?? "Something went wrong. Please try again.");
    }
    router.push(`/verify-email?${new URLSearchParams({ email, next })}`);
  }

  return (
    <div className="space-y-6">
      {error && <Notice>{error}</Notice>}
      <form onSubmit={onSubmit} className="space-y-5">
        <Field label="Full name" name="name" autoComplete="name" required maxLength={80} placeholder="Your name" />
        <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          placeholder="At least 8 characters"
        />
        <SubmitButton pending={pending}>Create account</SubmitButton>
        <p className="text-center text-xs leading-relaxed text-muted">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-4 hover:text-fg">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-fg">
            Privacy Policy
          </Link>
          .
        </p>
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
