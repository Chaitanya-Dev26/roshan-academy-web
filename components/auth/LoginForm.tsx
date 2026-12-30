"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";
import { btnSecondary } from "@/components/landing-v2/ui";
import {
  Divider,
  EmailFormCover,
  Field,
  FormHead,
  Notice,
  PasswordField,
  SubmitButton,
  authLink,
} from "./light/fields";
import ForgotPasswordForm from "./ForgotPasswordForm";
import GoogleButton from "./GoogleButton";

type Errors = { email?: string; password?: string };

const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** Google logins that fail come back here with ?error=google and the reason as a second error */
function googleNotice(errors: string[], emailLogin: boolean) {
  if (!errors.includes("google")) return null;
  if (!errors.includes("account_not_linked"))
    return "Google sign-in didn't complete. Please try again.";
  return emailLogin
    ? "You already signed up with this email and a password, but haven't confirmed it yet. Log in with them below, and we'll help you confirm your email."
    : "This email has an unfinished sign-up, so Google can't use it yet. Please choose another Google account, or ask us to remove the old sign-up.";
}

export default function LoginForm({
  google,
  emailLogin,
}: {
  google: boolean;
  emailLogin: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  // Problems that aren't about one field (rate limit, Google, unknown)
  const [notice, setNotice] = useState<string | null>(
    googleNotice(params.getAll("error"), emailLogin),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  // Kept here so it carries over to the forgot-password form
  const [email, setEmail] = useState("");

  // ?forgot=1 swaps the login form for the forgot-password form, keeping ?next= either way
  const forgot = emailLogin && params.get("forgot") === "1";
  const keepNext: Record<string, string> = params.get("next") ? { next } : {};
  const loginHref = `/login${params.get("next") ? `?${new URLSearchParams(keepNext)}` : ""}`;
  const forgotHref = `/login?${new URLSearchParams({ forgot: "1", ...keepNext })}`;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");

    const address = email.trim();
    const found: Errors = {};
    if (!address) found.email = "Enter your email.";
    else if (!looksLikeEmail(address))
      found.email = "That doesn't look like an email address.";
    if (!password) found.password = "Enter your password.";
    setErrors(found);
    setNotice(null);
    if (found.email || found.password) return;

    setPending(true);
    const { error } = await authClient.signIn.email({
      email: address,
      password,
    });
    if (error) {
      setPending(false);
      if (error.code === "EMAIL_NOT_VERIFIED") {
        const q = new URLSearchParams({
          email: address,
          unverified: "1",
          next,
        });
        router.push(`/verify-email?${q}`);
        return;
      }
      if (error.status === 429)
        return setNotice(
          "Too many attempts. Please wait a minute and try again.",
        );
      if (error.code === "INVALID_EMAIL_OR_PASSWORD")
        return setErrors({ password: "Incorrect email or password." });
      return setNotice(
        error.message ?? "Something went wrong. Please try again.",
      );
    }
    router.replace(next);
    router.refresh();
  }

  // Clear a field's error as soon as the user edits it
  const clear = (key: keyof Errors) => () => {
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  if (forgot) {
    return (
      <ForgotPasswordForm
        key="forgot"
        initialEmail={email}
        backHref={loginHref}
      />
    );
  }

  return (
    <div key="login" className="auth-swap">
      <FormHead title="Welcome back">
        Log in to pick up your lessons where you left off.
      </FormHead>
      <div className="space-y-6">
        {notice && <Notice>{notice}</Notice>}
        {/* Shown even before Google sign-in is configured, so the design can be reviewed */}
        <GoogleButton
          next={next}
          onProblem={setNotice}
          className={`${btnSecondary} w-full gap-3 disabled:opacity-70`}
          onUnavailable={
            google
              ? undefined
              : () =>
                  setNotice(
                    "Google sign-in isn't set up yet. Please use your email for now.",
                  )
          }
        />
        <Divider label="or log in with email" />
        <EmailFormCover on={!emailLogin}>
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <Field
            label="Email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            error={errors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              clear("email")();
            }}
          />
          <PasswordField
            label="Password"
            name="password"
            autoComplete="current-password"
            placeholder="Your password"
            error={errors.password}
            onChange={clear("password")}
            hint={
              <Link
                href={forgotHref}
                scroll={false}
                className={`${authLink} text-[13px]`}
              >
                Forgot password?
              </Link>
            }
          />
          <div className="pt-1">
            <SubmitButton pending={pending}>
              {pending ? "Logging in…" : "Log in"}
            </SubmitButton>
          </div>
        </form>
        </EmailFormCover>
      </div>
    </div>
  );
}
