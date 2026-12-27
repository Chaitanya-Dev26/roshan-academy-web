/**
 * Creates the plans students can buy (tier × monthly/yearly) from the prices in lib/content.ts,
 * and the matching plans in Razorpay (test or live, whichever keys are in .env.local):
 *   npm run billing:plans
 * Safe to run again. Razorpay plans can't be edited, so if a price changed, a new Razorpay plan is created;
 * existing subscribers stay on their old price until they re-subscribe.
 * Test and live keys have separate plans. After changing from test to live keys, run it once more: it notices that
 * Razorpay doesn't know the saved plans and creates new ones.
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { plan, type PlanInterval } from "@/db/schema";
import { pricing } from "@/lib/content";
import { createPlan, fetchPlan, isUnknownId } from "@/lib/razorpay";
import { razorpayKeys, razorpayTestMode } from "@/lib/env";
import { tiers, type Tier } from "@/lib/course-meta";

/** Does Razorpay know this plan with the keys we have now? Any other problem stops the script, so it can't make doubles. */
const isKnown = (id: string) =>
  fetchPlan(id).then(
    () => true,
    (e) => {
      if (isUnknownId(e)) return false;
      throw e;
    },
  );

async function main() {
  if (!razorpayKeys) console.warn("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set: saving plans locally only, without Razorpay plan ids.\n");
  else console.log(`Razorpay ${razorpayTestMode ? "TEST" : "LIVE"} mode\n`);

  for (const p of pricing.plans) {
    const tier = p.name.toLowerCase() as Tier;
    if (!tiers.includes(tier)) throw new Error(`Unknown tier in pricing: ${p.name}`);

    for (const interval of ["monthly", "yearly"] as PlanInterval[]) {
      const slug = `${tier}-${interval}`;
      const amountPaise = Math.round((interval === "monthly" ? p.monthly : p.yearly) * 100);
      const name = `${p.name} · ${interval === "monthly" ? "Monthly" : "Yearly"}`;
      const [existing] = await db.select().from(plan).where(eq(plan.slug, slug)).limit(1);

      // A new Razorpay plan is needed when there's none yet, the price changed, or it was made with the other keys
      let razorpayPlanId = existing?.amountPaise === amountPaise ? existing.razorpayPlanId : null;
      if (razorpayPlanId && razorpayKeys && !(await isKnown(razorpayPlanId))) razorpayPlanId = null;
      if (!razorpayPlanId && razorpayKeys) {
        const rz = await createPlan({ period: interval, name: `Roshan Trading Academy · ${name}`, amountPaise, notes: { slug } });
        razorpayPlanId = rz.id;
      }

      if (existing) {
        await db.update(plan).set({ name, amountPaise, razorpayPlanId, active: true }).where(eq(plan.id, existing.id));
      } else {
        await db.insert(plan).values({ slug, tier, interval, name, amountPaise, razorpayPlanId });
      }
      console.log(`${slug.padEnd(18)} ₹${(amountPaise / 100).toLocaleString("en-IN").padStart(7)}  ${razorpayPlanId ?? "(no Razorpay plan)"}`);
    }
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
