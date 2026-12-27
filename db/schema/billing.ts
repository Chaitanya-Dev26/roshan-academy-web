import { relations } from "drizzle-orm";
import { boolean, index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tierEnum } from "./content";
import { subscriptionProviders, subscriptionStatuses } from "../../lib/access-rules";

export const subscriptionProviderEnum = pgEnum("subscription_provider", subscriptionProviders);
export const subscriptionStatusEnum = pgEnum("subscription_status", subscriptionStatuses);
export const planIntervals = ["monthly", "yearly"] as const;
export type PlanInterval = (typeof planIntervals)[number];
export const planIntervalEnum = pgEnum("plan_interval", planIntervals);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};

/**
 * What students can buy. One row per tier × billing interval, e.g. "pro-monthly".
 * Filled by `npm run billing:plans`, which also creates the matching Razorpay plan.
 * Razorpay plans can't be edited, so a price change creates a new Razorpay plan (existing subscribers keep theirs).
 */
export const plan = pgTable("plan", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  tier: tierEnum("tier").notNull(),
  interval: planIntervalEnum("interval").notNull(),
  name: text("name").notNull(),
  /** Price in paise (₹2,499 = 249900) */
  amountPaise: integer("amount_paise").notNull(),
  currency: text("currency").notNull().default("INR"),
  razorpayPlanId: text("razorpay_plan_id").unique(),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

/**
 * Who can watch what, and until when. One row per grant or paid subscription.
 * - provider "manual": access Roshan gives from the admin panel (free students, friends, refunds).
 * - provider "razorpay": a paid subscription, kept in sync with Razorpay (webhooks + checkout + billing page).
 * Whether a row gives access right now is decided in one place: lib/access-rules.ts.
 */
export const subscription = pgTable(
  "subscription",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tier: tierEnum("tier").notNull(),
    provider: subscriptionProviderEnum("provider").notNull(),
    status: subscriptionStatusEnum("status").notNull(),
    /** The plan bought (paid subscriptions only) */
    planId: uuid("plan_id").references(() => plan.id, { onDelete: "set null" }),
    currentStart: timestamp("current_start", { withTimezone: true }),
    /** End of the paid (or granted) period. Null on a manual grant means "no end date". */
    currentEnd: timestamp("current_end", { withTimezone: true }),
    /** The student cancelled it themselves. They keep access until currentEnd, and Razorpay can't charge any more. */
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    razorpaySubscriptionId: text("razorpay_subscription_id").unique(),
    /** Admin's note on a manual grant, e.g. "Scholarship" */
    note: text("note"),
    /** Admin who made a manual grant */
    grantedBy: text("granted_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("subscription_user_idx").on(t.userId)],
);

/** Each charge Razorpay makes (first payment and every renewal), for the billing history */
export const payment = pgTable(
  "payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscription.id, { onDelete: "set null" }),
    razorpayPaymentId: text("razorpay_payment_id").notNull().unique(),
    amountPaise: integer("amount_paise").notNull(),
    currency: text("currency").notNull().default("INR"),
    /** Razorpay payment status: captured, failed… "refunded" when all of it went back, "chargeback" when the bank took it back */
    status: text("status").notNull(),
    method: text("method"),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index("payment_user_idx").on(t.userId)],
);

/** Razorpay webhook events already handled. Razorpay may send the same event more than once. */
export const webhookEvent = pgTable("webhook_event", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull(),
  event: text("event").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
});

export const planRelations = relations(plan, ({ many }) => ({
  subscriptions: many(subscription),
}));

export const subscriptionRelations = relations(subscription, ({ one, many }) => ({
  user: one(user, { fields: [subscription.userId], references: [user.id] }),
  plan: one(plan, { fields: [subscription.planId], references: [plan.id] }),
  payments: many(payment),
}));

export const paymentRelations = relations(payment, ({ one }) => ({
  user: one(user, { fields: [payment.userId], references: [user.id] }),
  subscription: one(subscription, { fields: [payment.subscriptionId], references: [subscription.id] }),
}));
