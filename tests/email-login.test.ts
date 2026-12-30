/** Logging in with email switched off (EMAIL_LOGIN), like on the live site. Needs no database: the addresses don't answer at all. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const SITE = "http://localhost:3000";
Object.assign(process.env, {
  NODE_ENV: "production",
  BETTER_AUTH_URL: SITE,
  BETTER_AUTH_SECRET: "x".repeat(32),
  DATABASE_URL: "postgres://nobody@127.0.0.1:9/none",
  GOOGLE_CLIENT_ID: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
  NEXT_PUBLIC_SENTRY_DSN: "",
  EMAIL_LOGIN: "",
});

describe("email login switched off", () => {
  it("is off on the live site unless it's switched on", async () => {
    assert.equal((await import("@/lib/env")).emailLogin, false);
  });
  it("nobody can make an account, log in or ask for an email", async () => {
    const { auth } = await import("@/lib/auth");
    const body = JSON.stringify({ name: "Asha Rao", email: "asha@example.test", password: "a-good-password" });
    for (const path of ["sign-up/email", "sign-up/email/", "sign-in/email", "request-password-reset", "send-verification-email"]) {
      const res = await auth.handler(new Request(`${SITE}/api/auth/${path}`, { method: "POST", headers: { "content-type": "application/json", origin: SITE }, body }));
      assert.equal(res.status, 404, path);
    }
  });
});
