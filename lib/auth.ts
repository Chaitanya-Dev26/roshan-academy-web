import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { sessionsOverLimit } from "@/lib/device-limit";
import * as schema from "@/db/schema";
import { emailLogin, env, googleEnabled } from "@/lib/env";
import { tellError } from "@/lib/problems";
import { resetPasswordEmail, sendEmail, verificationEmail } from "@/lib/email";

export const auth = betterAuth({
  appName: "Roshan Trading Academy",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.BETTER_AUTH_URL],
  database: drizzleAdapter(db, { provider: "pg", schema }),

  // The forms are covered then, and these addresses don't answer either
  disabledPaths: emailLogin ? [] : ["/sign-up/email", "/sign-in/email", "/request-password-reset", "/send-verification-email"],

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    // Not awaited on purpose (timing attacks); sendEmail finishes in the background
    sendResetPassword: async ({ user, url }) => {
      sendEmail(resetPasswordEmail(user.email, url), user.id);
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    // Off: the login form sends unverified users to /verify-email, which resends with the right redirect
    sendOnSignIn: false,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      sendEmail(verificationEmail(user.email, url), user.id);
    },
  },

  socialProviders: googleEnabled
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID!,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
          prompt: "select_account",
        },
      }
    : {},

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh the expiry once a day of activity
    // Signed copy of the session in a cookie, so most requests skip the database.
    // Trade-off: a revoked/banned session can stay valid for up to 5 minutes.
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },

  rateLimit: {
    // Serverless functions don't share memory, so counters live in Postgres
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 3 },
      "/send-verification-email": { window: 60, max: 3 },
      "/change-password": { window: 15 * 60, max: 5 },
    },
  },

  // A wrong password isn't an error of ours. Everything else here is.
  onAPIError: {
    onError: (e) => {
      if (isAPIError(e) && e.statusCode < 500) return;
      tellError(e, "/api/auth", { kind: "login-down", subject: "" });
    },
  },

  databaseHooks: {
    session: {
      create: {
        // Device limit: after each login, end this student's least recently used sessions beyond MAX_DEVICES
        after: async (created) => {
          if (created.impersonatedBy) return; // admin "view as student" sessions don't count
          const [owner] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.id, created.userId)).limit(1);
          if (!owner || owner.role === "admin") return;
          const sessions = await db
            .select({ id: schema.session.id, updatedAt: schema.session.updatedAt, expiresAt: schema.session.expiresAt })
            .from(schema.session)
            .where(eq(schema.session.userId, created.userId));
          const over = sessionsOverLimit(sessions, created.id);
          if (over.length) await db.delete(schema.session).where(and(eq(schema.session.userId, created.userId), inArray(schema.session.id, over)));
        },
      },
    },
  },

  // nextCookies must stay last so server actions can set auth cookies
  plugins: [admin(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
