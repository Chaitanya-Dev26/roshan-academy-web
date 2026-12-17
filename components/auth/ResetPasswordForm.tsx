"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { btnPrimary } from "@/components/landing-v2/ui";
import { BackToLogin, FormHead, Notice, PasswordField, PasswordStrength, SubmitButton, Tick } from "./light/fields";

type Errors = { password?: string; confirm?: string };

export default function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const linkError = params.get("error");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  if (linkError || !token || expired) {
    return (
      <div>
        <FormHead title="This link has expired">
          Reset links work once and expire after 1 hour. Ask for a new one and use it straight away.
        </FormHead>
        <Link href="/forgot-password" className={`${btnPrimary} w-full`}>
          Request a new link
        </Link>
        <div className="mt-8 border-t border-line pt-6">
          <BackToLogin />
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div>
        <FormHead title="Password changed">
          You can now log in with your new password. For safety, you&apos;ve been logged out on your other devices.
        </FormHead>
        <Link href="/login" className={`${btnPrimary} w-full`}>
          Log in
        </Link>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: Errors = {};
    if (password.length < 8) found.password = "Use at least 8 characters.";
    if (!confirm) found.confirm = "Type the new password again.";
    else if (password !== confirm) found.confirm = "The two passwords don't match.";
    setErrors(found);
    setNotice(null);
    if (found.password || found.confirm) return;

    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
    setPending(false);
    if (error) {
      if (error.code === "INVALID_TOKEN") return setExpired(true);
      return setNotice(error.message ?? "Something went wrong. Please try again.");
    }
    setDone(true);
  }

  const matches = confirm.length > 0 && confirm === password;

  return (
    <div>
      <FormHead title="Choose a new password">Pick something you haven&apos;t used here before.</FormHead>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {notice && <Notice>{notice}</Notice>}
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          maxLength={128}
          placeholder="Create a password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
          }}
          below={<PasswordStrength value={password} />}
        />
        <PasswordField
          label="Confirm password"
          name="confirm"
          autoComplete="new-password"
          maxLength={128}
          placeholder="Type it again"
          value={confirm}
          error={errors.confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            if (errors.confirm) setErrors((p) => ({ ...p, confirm: undefined }));
          }}
          below={
            matches && !errors.confirm ? (
              <p className="mt-2 flex items-center gap-1.5 text-[13px] text-[#067647]">
                <Tick on />
                Passwords match
              </p>
            ) : null
          }
        />
        <div className="pt-1">
          <SubmitButton pending={pending}>{pending ? "Saving…" : "Change password"}</SubmitButton>
        </div>
      </form>
    </div>
  );
}
