"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";
import { btnSecondary } from "@/components/landing-v2/ui";
import { Divider, EmailFormCover, Field, Notice, PasswordField, PasswordStrength, SubmitButton, authLink } from "./light/fields";
import GoogleButton from "./GoogleButton";

type Errors = { name?: React.ReactNode; email?: React.ReactNode; password?: React.ReactNode };

const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function SignupForm({ google, emailLogin }: { google: boolean; emailLogin: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();

    const found: Errors = {};
    if (!name) found.name = "Enter your name.";
    if (!email) found.email = "Enter your email.";
    else if (!looksLikeEmail(email)) found.email = "That doesn't look like an email address.";
    if (password.length < 8) found.password = "Use at least 8 characters.";
    setErrors(found);
    setNotice(null);
    if (found.name || found.email || found.password) return;

    setPending(true);
    const { error } = await authClient.signUp.email({
      name,
      email,
      password,
      // Where the link in the verification email lands (signed in, thanks to autoSignInAfterVerification)
      callbackURL: `/verify-email?${new URLSearchParams({ verified: "1", next })}`,
    });
    if (error) {
      setPending(false);
      if (error.status === 429) return setNotice("Too many attempts. Please wait a minute and try again.");
      if (error.code?.startsWith("USER_ALREADY_EXISTS"))
        return setErrors({
          email: (
            <>
              An account with this email already exists.{" "}
              <Link href={`/login?${new URLSearchParams({ next })}`} className={authLink}>
                Log in instead
              </Link>
            </>
          ),
        });
      if (error.code === "PASSWORD_TOO_SHORT") return setErrors({ password: "Use at least 8 characters." });
      return setNotice(error.message ?? "Something went wrong. Please try again.");
    }
    router.push(`/verify-email?${new URLSearchParams({ email, next })}`);
  }

  // Clear a field's error as soon as the user edits it
  const clear = (key: keyof Errors) => () => {
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  return (
    <div className="space-y-6">
      {notice && <Notice>{notice}</Notice>}
      {/* Shown even before Google sign-in is configured, so the design can be reviewed */}
      <GoogleButton
        next={next}
        onProblem={setNotice}
        className={`${btnSecondary} w-full gap-3 disabled:opacity-70`}
        onUnavailable={google ? undefined : () => setNotice("Google sign-in isn't set up yet. Please use your email for now.")}
      />
      <Divider label="or sign up with email" />
      <EmailFormCover on={!emailLogin}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="Full name" name="name" autoComplete="name" maxLength={80} placeholder="Your name" error={errors.name} onChange={clear("name")} />
        <Field
          label="Email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email}
          onChange={clear("email")}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          maxLength={128}
          placeholder="Create a password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            clear("password")();
          }}
          below={<PasswordStrength value={password} />}
        />
        <div className="pt-1">
          <SubmitButton pending={pending}>{pending ? "Creating your account…" : "Create account"}</SubmitButton>
        </div>
      </form>
      </EmailFormCover>
      <p className="text-center text-[13px] leading-relaxed text-muted">
        By creating an account you agree to the{" "}
        <Link href="/terms" className="underline underline-offset-4 transition-colors hover:text-fg">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-4 transition-colors hover:text-fg">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
