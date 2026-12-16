/**
 * Give a user a role, e.g. make Roshan an admin after he signs up:
 *   npm run user:role -- roshan@example.com admin
 *   npm run user:role -- someone@example.com user
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";

const ROLES = ["user", "admin"] as const;

async function main() {
  const [email, role = "admin"] = process.argv.slice(2);
  if (!email || !ROLES.includes(role as (typeof ROLES)[number])) {
    console.error(`Usage: npm run user:role -- <email> [${ROLES.join("|")}]`);
    process.exit(1);
  }
  const rows = await db
    .update(user)
    .set({ role })
    .where(eq(user.email, email.toLowerCase()))
    .returning({ id: user.id, email: user.email, role: user.role });
  if (rows.length === 0) {
    console.error(`No user with email ${email}. They need to sign up first.`);
    process.exit(1);
  }
  console.log(`${rows[0].email} is now "${rows[0].role}". They may need to log out and back in (sessions cache for up to 5 minutes).`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
