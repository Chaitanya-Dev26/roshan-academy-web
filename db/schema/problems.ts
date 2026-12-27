import { sql } from "drizzle-orm";
import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import type { Details } from "../../lib/problem-texts";

/**
 * Everything that went wrong, for Admin → Problems. The words are in lib/problem-texts.ts, so a better sentence also
 * improves old entries. One open row per kind and subject: if it happens again, that row counts up.
 */
export const problem = pgTable(
  "problem",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Which problem, e.g. "paid-no-answer" */
    kind: text("kind").notNull(),
    /** What it's about: a plan or payment at Razorpay, or the student. Empty when it's about the whole site. */
    subject: text("subject").notNull().default(""),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    /** What the sentences need: the plan, the price, the reason… */
    details: jsonb("details").$type<Details>().notNull().default({}),
    /** The line for the developer, e.g. "GET /subscriptions/sub_… got no answer" */
    technical: text("technical").notNull().default(""),
    /** The last payment or message it was about, so that hearing of it twice doesn't count twice */
    ref: text("ref").notNull().default(""),
    times: integer("times").notNull().default(1),
    firstAt: timestamp("first_at", { withTimezone: true }).defaultNow().notNull(),
    lastAt: timestamp("last_at", { withTimezone: true }).defaultNow().notNull(),
    /** Empty while it's open */
    solvedAt: timestamp("solved_at", { withTimezone: true }),
    /** The admin who ticked it off. Empty when it solved itself. */
    solvedBy: text("solved_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [uniqueIndex("problem_open_idx").on(t.kind, t.subject).where(sql`${t.solvedAt} is null`), index("problem_last_idx").on(t.lastAt), index("problem_user_idx").on(t.userId)],
);
