/**
 * Sends every problem message once, to see that the emails arrive and what the admin looks like. Only for the demo:
 *   npm run problems:test            saves one of each and sends the emails (they start with "Test:")
 *   npm run problems:test -- clear   removes them from the demo again
 *   npm run problems:test -- bunny-down,page-crashed   only these
 */
import { eq, like } from "drizzle-orm";

const PREFIX = "test:";
/** These have details of their own, and a price too */
const PAYMENT = ["payment-failed", "webhook-incomplete", "pay-method-down", "pay-method-problems", "dispute-open", "many-failed", "buy-refused"];

async function main() {
  if (!process.env.DATABASE_URL?.endsWith("/roshan_demo")) throw new Error("Only for the demo database. Start it with: npm run problems:test");
  process.env.PROBLEM_EMAILS = "1";
  const { db, schema } = await import("@/db");
  const removed = await db.delete(schema.problem).where(like(schema.problem.subject, `${PREFIX}%`)).returning({ id: schema.problem.id });
  if (removed.length) console.info(`Removed ${removed.length} earlier test messages`);
  const wanted = process.argv[2];
  if (wanted === "clear") return db.$client.end();

  await import("../sentry.server.config");
  const Sentry = await import("@sentry/nextjs");
  const { mailProblem } = await import("@/lib/problem-mail");
  const { emailTrouble, failureReason, googleTrouble, needsYou, problemKinds } = await import("@/lib/problem-texts");
  const { allSaved, tell } = await import("@/lib/problems");
  const kinds = wanted ? problemKinds.filter((k) => wanted.split(",").includes(k)) : problemKinds;
  const [student] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, "student-test@example.test"));
  const video = { what: "Reading candles" };
  const special: Record<string, object> = {
    "bunny-down": { answer: "answered with an error (503)" },
    "video-failed": video,
    "video-missing": video,
    "video-not-starting": video,
    "upload-stopped": video,
    "email-failed": { what: "the email to confirm their account", ...emailTrouble({ message: "You can only send testing emails to your own email address" }) },
    "google-one": { reason: googleTrouble("account_not_linked")?.reason },
    "page-crashed": { page: "Billing page" },
    "button-failed": { page: "admin's page of a module", by: "admin" },
    "part-failed": { what: "The search" },
    "browser-error": { page: "video page" },
    "payment-failed": { method: "UPI", ...failureReason({ error_reason: "bank_technical_error" }) },
    "webhook-incomplete": { what: "a payment" },
    "pay-method-down": { what: "UPI" },
    "pay-method-problems": { what: "PhonePe" },
    "dispute-open": { until: "3 Jan 2027" },
    "many-failed": { count: 3 },
    "buy-refused": { answer: "refused: “The id provided does not exist”" },
  };
  const wholeSite = ["razorpay-keys", "webhook-secret", "many-failed", "pay-method-down", "pay-method-problems", "paid-unknown", "webhook-incomplete", "db-down", "bunny-down", "bunny-keys", "video-failed", "video-missing", "videos-down", "upload-stopped", "login-down", "google-down", "google-one", "button-failed", "part-failed"];
  for (const kind of kinds) {
    const about = {
      userId: wholeSite.includes(kind) ? undefined : student?.id,
      subject: PREFIX + kind,
      details: special[kind] && !PAYMENT.includes(kind) ? special[kind] : { plan: "Starter · Monthly", paise: 99900, ...special[kind] },
      technical: "TEST, nothing really happened: GET /example got no answer: fetch failed",
    };
    // With the database down there's no way to save it, so that one is only an email
    if (kind === "db-down") mailProblem(kind, about);
    else tell(kind, about);
  }
  await allSaved();
  console.info(`Sent ${kinds.filter(needsYou).length} to Sentry (arrived: ${await Sentry.flush(10_000)}), saved ${kinds.filter((k) => k !== "db-down").length} for the admin`);
  await db.$client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
