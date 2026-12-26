import { connection } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcement } from "@/db/schema";
import { mentor } from "@/lib/content";
import { DEMO, demoAnnouncements } from "@/lib/dashboard-demo";
import BellMenu from "./BellMenu";

/** Announcements from Roshan, behind a bell in the top bar */
export default async function Bell() {
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  if (DEMO) await connection();
  const rows = DEMO ? demoAnnouncements(new Date()) : await db.select().from(announcement).orderBy(desc(announcement.createdAt)).limit(6);
  const items = rows.map((a) => ({ id: a.id, title: a.title, body: a.body, at: a.createdAt.toISOString() }));
  return <BellMenu items={items} from={mentor.name} role={mentor.role} />;
}

export function BellFallback() {
  return <div className="size-10 rounded-full border border-line bg-white" aria-hidden />;
}
