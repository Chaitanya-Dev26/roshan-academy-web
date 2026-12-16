/**
 * Add the six modules from the landing page as drafts, so the admin panel doesn't start empty.
 * Safe to run more than once: modules that already exist (same URL name) are left untouched.
 *   npm run db:seed
 */
import { max } from "drizzle-orm";
import { db } from "@/db";
import { courseModule } from "@/db/schema";
import { curriculum } from "@/lib/content";
import { slugify, type Tier } from "@/lib/course-meta";

// The landing page's Starter plan includes "Foundations & Price Action"; everything else needs Pro
const tierFor = (index: number): Tier => (index < 2 ? "starter" : "pro");

async function main() {
  const [{ top }] = await db.select({ top: max(courseModule.position) }).from(courseModule);
  let position = top ?? 0;

  const rows = curriculum.modules.map((m, i) => ({
    slug: slugify(m.title),
    title: m.title,
    description: m.desc,
    minTier: tierFor(i),
    published: false,
    position: ++position,
  }));

  const inserted = await db
    .insert(courseModule)
    .values(rows)
    .onConflictDoNothing({ target: courseModule.slug })
    .returning({ title: courseModule.title });

  console.log(inserted.length ? `Added ${inserted.length} draft modules:\n  ${inserted.map((r) => r.title).join("\n  ")}` : "All modules already exist. Nothing to do.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
