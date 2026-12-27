import "server-only";
import { after } from "next/server";
import { and, countDistinct, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { problem } from "@/db/schema";
import { databaseIsDown, inShort, keepDetails, mailDatabaseDown, mailProblem } from "@/lib/problem-mail";
import { partAt } from "@/lib/places";
import { needsYou, razorpayAnswer as answerInWords, type Details, type ProblemKind } from "@/lib/problem-texts";
import { BunnyError } from "@/lib/bunny";
import type { RazorpayError } from "@/lib/razorpay";

/**
 * When something goes wrong: `tell` saves it for Admin → Problems and sends an email if someone has to look.
 * When it's over: `solved` closes it. Both work after the answer, so nobody waits, and neither ever throws.
 * The sentences are in lib/problem-texts.ts, the email in lib/problem-mail.ts.
 */

export type About = {
  /** The student it happened to */
  userId?: string;
  /** What makes it a problem of its own, e.g. the plan at Razorpay. Without it there's one for each student. */
  subject?: string;
  /** The payment or message behind it. Hearing of the same one twice doesn't count twice. */
  ref?: string;
  details?: Details;
  /** For the developer: which request, and what came back. No names or emails. */
  technical?: string;
  /** Don't count it again if it's already open */
  once?: boolean;
};

const running = new Set<Promise<void>>();
/** For tests: waits until everything is saved */
export const allSaved = async () => {
  while (running.size) await Promise.all(running);
};

function later(task: () => Promise<unknown>) {
  const run = () => {
    const work: Promise<void> = task().then(
      () => undefined,
      // While the database is down there's nowhere to save it. The email doesn't need the database.
      (e: unknown) => console.error("[problem] couldn't be saved:", e instanceof Error ? e.message.split("\n")[0] : e),
    );
    running.add(work);
    return work.finally(() => running.delete(work));
  };
  try {
    after(run);
  } catch {
    void run(); // not inside a request, e.g. in a test
  }
}

export function tell(kind: ProblemKind, about: About = {}) {
  console.error(`[problem] ${kind}: ${about.technical ?? ""}`);
  if (needsYou(kind)) mailProblem(kind, about);
  later(() => save(kind, about));
}

/**
 * An error that nobody expected, at a place like "GET /billing". You get the plain message, and Sentry keeps the whole
 * error for the developer. Without a `kind` it's something that runs in the background.
 */
export function tellError(error: unknown, place: string, { kind = "part-failed", capture, ...about }: About & { kind?: ProblemKind; capture?: () => void } = {}) {
  if (databaseIsDown(error)) return mailDatabaseDown(error, place);
  const what = partAt(/\/[^\s,]*/.exec(place)?.[0] ?? "");
  tell(kind, { subject: what, ...about, details: { ...(kind === "part-failed" && { what }), ...about.details }, technical: `${place}: ${inShort(error)}` });
  keepDetails(error, place, capture);
}

/** The same for a request to Razorpay that didn't work. If it refuses our keys, that's a problem of its own. */
export function tellRazorpay(kind: ProblemKind, e: RazorpayError, about: About = {}) {
  const technical = [about.technical, e.message].filter(Boolean).join(": ");
  if (e.status === 401) tell("razorpay-keys", { technical });
  if (e.status === 401 && kind.startsWith("buy-")) return; // nobody can buy then, so one message is enough
  tell(kind, { ...about, technical, details: { ...about.details, answer: answerInWords(e) } });
}

/** The same for a request to Bunny that didn't work */
export function tellBunny(e: unknown, place: string) {
  if (!(e instanceof BunnyError)) return tellError(e, place);
  tell(e.status === 401 ? "bunny-keys" : "bunny-down", { technical: `${place}: ${e.message}`, details: e.status === 401 ? {} : { answer: answerInWords(e) } });
}
/** Bunny answered, so it works again */
export const bunnyWorks = () => solved({ kinds: ["bunny-down", "bunny-keys"] });

async function save(kind: ProblemKind, { userId, subject, ref = "", details = {}, technical = "", once = false }: About) {
  await db
    .insert(problem)
    .values({ kind, subject: subject ?? userId ?? "", userId, ref, details, technical })
    .onConflictDoUpdate({
      target: [problem.kind, problem.subject],
      targetWhere: sql`${problem.solvedAt} is null`,
      set: {
        times: once ? sql`${problem.times}` : sql`${problem.times} + case when excluded.ref <> '' and excluded.ref = ${problem.ref} then 0 else 1 end`,
        lastAt: sql`excluded.last_at`,
        // What an earlier message knew, such as the bank's reason, stays unless this one knows better
        details: sql`${problem.details} || excluded.details`,
        technical: sql`excluded.technical`,
        ref: sql`case when excluded.ref = '' then ${problem.ref} else excluded.ref end`,
      },
    });
  if (COULDNT_PAY.includes(kind) && !details.own) await checkForMany("many-failed", COULDNT_PAY);
  if (kind === "video-not-starting") await checkForMany("videos-down", [kind]);
}

const COULDNT_PAY: ProblemKind[] = ["payment-failed", "buy-no-answer", "buy-refused", "window-blocked"];
/** One student with a declined card is normal. This many different ones within an hour isn't. */
const MANY = 3;

async function checkForMany(tellAs: ProblemKind, kinds: ProblemKind[]) {
  const [r] = await db
    .select({ students: countDistinct(problem.userId) })
    .from(problem)
    .where(and(inArray(problem.kind, kinds), gte(problem.lastAt, new Date(Date.now() - 60 * 60 * 1000)), sql`${problem.details}->>'own' is null`));
  if (r && r.students >= MANY) tell(tellAs, { details: { count: r.students }, technical: `${r.students} students in the last hour: ${kinds.join(", ")}` });
}

/** It's over. Closes every open problem that matches one of these. */
export function solved(...which: { kinds: ProblemKind[]; subject?: string; userId?: string }[]) {
  const matches = which.map((w) => and(inArray(problem.kind, w.kinds), w.subject === undefined ? undefined : eq(problem.subject, w.subject), w.userId === undefined ? undefined : eq(problem.userId, w.userId)));
  later(() =>
    db
      .update(problem)
      .set({ solvedAt: new Date() })
      .where(and(isNull(problem.solvedAt), or(...matches))),
  );
}
