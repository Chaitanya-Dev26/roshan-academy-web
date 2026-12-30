import { z } from "zod";

// Not `import "server-only"`: the Better Auth CLI loads this file outside Next and can't resolve it.
// This guard (and the missing secrets in a browser bundle) still stops it running on the client.
if (typeof window !== "undefined") {
  throw new Error("lib/env.ts is server-only and was imported from client code");
}

// Server-side environment, validated once at startup. Import `env` instead of reading process.env.
const optional = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  DATABASE_URL: z.url(),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  RESEND_API_KEY: optional,
  EMAIL_FROM: z.string().min(3).default("Roshan Trading Academy <onboarding@resend.dev>"),
  // "on" or "off": logging in and signing up with email and password. See emailLogin below.
  EMAIL_LOGIN: optional,
  // Bunny Stream (videos). All optional until Phase 2 is set up; uploads are disabled when unset.
  BUNNY_STREAM_LIBRARY_ID: optional,
  BUNNY_STREAM_API_KEY: optional,
  BUNNY_STREAM_READ_ONLY_KEY: optional,
  BUNNY_STREAM_CDN_HOSTNAME: optional,
  BUNNY_STREAM_TOKEN_KEY: optional,
  // Razorpay (subscriptions). Optional; nobody can pay unless all three are set.
  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,
  // Emails (separated by commas) that may try payments on the live site while it has test keys. Admins always can.
  RAZORPAY_TEST_EMAILS: optional,
  // Sentry (error monitoring). Optional; nothing is sent when the DSN is unset. The DSN is also read directly
  // in instrumentation-client.ts and sentry.*.config.ts; the other three are only used at build time.
  NEXT_PUBLIC_SENTRY_DSN: optional,
  // Set to 1 to get the emails about problems from your own computer too (they start with "Test:")
  PROBLEM_EMAILS: optional,
  SENTRY_ORG: optional,
  SENTRY_PROJECT: optional,
  SENTRY_AUTH_TOKEN: optional,
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment variables (see .env.example):\n${issues}`);
}

export const env = parsed.data;

export const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** Uploads need the library id + API key; webhooks additionally need the read-only key. */
export const bunnyEnabled = Boolean(env.BUNNY_STREAM_LIBRARY_ID && env.BUNNY_STREAM_API_KEY);

/** Enough to talk to Razorpay: create plans, look up a payment, cancel a plan */
export const razorpayKeys = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

/** Selling also needs the webhook secret: without it we'd never hear about renewals, failed payments and refunds. */
export const razorpayEnabled = razorpayKeys && Boolean(env.RAZORPAY_WEBHOOK_SECRET);

/** With test keys, payments look real but no money moves */
export const razorpayTestMode = Boolean(env.RAZORPAY_KEY_ID?.startsWith("rzp_test_"));

/** On the live site (and in any production build) */
export const isLiveSite = env.NODE_ENV === "production";

/**
 * Email and password, next to Google. Off on the live site until a domain is connected in Resend: the email to confirm
 * the account wouldn't arrive, and the unconfirmed account then blocks Google for the same address.
 * To switch it on there: EMAIL_LOGIN=on in Vercel, then deploy again.
 */
export const emailLogin = env.EMAIL_LOGIN ? env.EMAIL_LOGIN === "on" : !isLiveSite;
