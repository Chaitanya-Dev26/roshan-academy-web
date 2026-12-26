/**
 * Fills the separate local database "roshan_demo" with a realistic academy: a full course, ~130 students,
 * subscriptions, payments, progress and notes. For trying out the admin and student pages:
 *   npm run demo:setup   (once, or again to start fresh)
 *   npm run dev:demo
 * Your normal local database and the live one are never touched: this refuses to run on anything else.
 */
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/db";
import { account, announcement, courseModule, lesson, lessonNote, lessonProgress, lessonResource, payment, plan, subscription, user } from "@/db/schema";
import type { SubscriptionStatus } from "@/lib/access-rules";
import { pricing } from "@/lib/content";
import { tiers, type Tier } from "@/lib/course-meta";
import { demoAnnouncements, demoCourse, demoNotes, demoResources } from "@/lib/dashboard-demo";
import { addSamplePictures } from "./demo-pictures";

const url = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/roshan_demo") {
  console.error("This only runs on the local demo database. Use: npm run demo:setup");
  process.exit(1);
}

const DAY = 864e5;
const now = new Date();
const ago = (days: number) => new Date(now.getTime() - days * DAY);

// The same "random" every time, so two people looking at the demo see the same academy
let seed = 20261226;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!;

const firstNames = "Aarav Aditi Akash Ananya Arjun Bhavna Chirag Deepa Dev Divya Farhan Gauri Harsh Isha Ishaan Jaya Kabir Kavya Kiran Lakshmi Manish Meera Mohit Naina Neel Nikhil Nisha Omkar Pooja Pranav Rahul Reena Ritu Rohan Sahil Sana Sandeep Shreya Siddharth Sneha Suresh Tanvi Uday Varun Vidya Vikram Yash Zara".split(" ");
const lastNames = "Agarwal Bansal Bhat Chauhan Das Desai Dutta Fernandes Ghosh Gupta Iyer Jain Joshi Kapoor Khan Kulkarni Kumar Malhotra Mehta Menon Mishra Nair Pandey Patel Pillai Rao Reddy Saxena Shah Sharma Shetty Singh Sinha Thakur Trivedi Varma Verma Yadav".split(" ");

async function insert<T>(rows: T[], run: (part: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += 500) await run(rows.slice(i, i + 500));
}

/** A real video from the normal local database, if there is one, so the player has something to play */
async function sampleVideo() {
  const main = postgres(`${url.protocol}//${url.username}@${url.host}/roshan`, { max: 1, onnotice: () => {} });
  try {
    const [row] = await main<{ id: string }[]>`select bunny_video_id as id from lesson where video_status = 'ready' and bunny_video_id is not null limit 1`;
    return row?.id ?? null;
  } catch {
    return null;
  } finally {
    await main.end();
  }
}

async function main() {
  // Real lessons each have their own video. Here they all share one, so lift that rule in this database only.
  await db.execute(sql`alter table lesson drop constraint if exists lesson_bunny_video_id_unique`);
  await db.execute(sql`truncate table "user", module, plan, announcement, rate_limit, verification, webhook_event restart identity cascade`);

  // ---------------- Course ----------------
  const course = demoCourse(now);
  const video = await sampleVideo();
  const modules = course.modules.map((m, i) => ({
    id: randomUUID(),
    slug: m.slug,
    title: m.title,
    description: m.description,
    outcomes: m.outcomes.join("\n"),
    about: m.about.join("\n"),
    requirements: m.requirements.join("\n"),
    audience: m.audience.join("\n"),
    // The pricing page says Pro has all 6 modules, so none is only for Mentorship
    minTier: m.minTier === "mentorship" ? ("pro" as const) : m.minTier,
    published: true,
    position: i + 1,
  }));
  await db.insert(courseModule).values(modules);
  const lessons = course.modules.flatMap((m, mi) =>
    m.lessons.map((l, li) => ({
      id: randomUUID(),
      moduleId: modules[mi]!.id,
      slug: l.slug,
      title: l.title,
      description: l.description,
      position: li + 1,
      durationSec: l.durationSec as number | null,
      bunnyVideoId: video,
      videoStatus: "ready" as "ready" | "failed" | "none",
      encodeProgress: 100,
      isFreePreview: li === 0 && mi < 3,
      published: true,
    })),
  );
  // A few things for the admin to notice: finished drafts, a failed video, a live lesson without a video
  const last = lessons.slice(-5);
  last.slice(0, 3).forEach((l) => (l.published = false));
  Object.assign(last[3]!, { published: false, videoStatus: "failed", bunnyVideoId: null, durationSec: null });
  Object.assign(last[4]!, { videoStatus: "none", bunnyVideoId: null, durationSec: null });
  await insert(lessons, (p) => db.insert(lesson).values(p));
  await addSamplePictures();
  await db.insert(lessonResource).values(demoResources().map((r) => ({ lessonId: lessons[0]!.id, title: r.title, url: r.url.startsWith("https://") ? r.url : "https://example.com" })));

  // ---------------- Plans ----------------
  const plans = pricing.plans.flatMap((p) =>
    (["monthly", "yearly"] as const).map((interval) => {
      const tier = p.name.toLowerCase() as Tier;
      return { id: randomUUID(), slug: `${tier}-${interval}`, tier, interval, name: `${p.name} · ${interval === "monthly" ? "Monthly" : "Yearly"}`, amountPaise: Math.round((interval === "monthly" ? p.monthly : p.yearly) * 100) };
    }),
  );
  await db.insert(plan).values(plans);

  // ---------------- People ----------------
  const password = await hashPassword("testpass123");
  const person = (name: string, email: string, joined: Date, role: string | null = null) => ({ id: randomUUID() as string, name, email, emailVerified: true, createdAt: joined, updatedAt: joined, role });
  const admin = person("Test Admin", "admin-test@example.test", ago(170), "admin");
  const me = person("Test Student", "student-test@example.test", ago(76));
  const free = person("New Student", "free-test@example.test", ago(0.2));
  const used = new Set<string>();
  const students = Array.from({ length: 131 }, () => {
    let name = "";
    do name = `${pick(firstNames)} ${pick(lastNames)}`;
    while (used.has(name));
    used.add(name);
    // More sign-ups in recent weeks: the academy is growing
    const joined = ago(Math.pow(rand(), 1.45) * 150);
    return { ...person(name, `${name.toLowerCase().replace(" ", ".")}@example.test`, joined), emailVerified: rand() > 0.06 };
  });
  await insert([admin, me, free, ...students], (p) => db.insert(user).values(p));
  // Only the three test accounts can log in
  await db.insert(account).values([admin, me, free].map((u) => ({ id: randomUUID(), accountId: u.id, providerId: "credential", userId: u.id, password, updatedAt: now })));

  // ---------------- Subscriptions and payments ----------------
  const subs: (typeof subscription.$inferInsert)[] = [];
  const payments: (typeof payment.$inferInsert)[] = [];
  const tierOf = new Map<string, Tier>();
  const buy = (userId: string, tier: Tier, interval: "monthly" | "yearly", start: Date, how: "active" | "ending" | "failing" | "ended") => {
    const p = plans.find((x) => x.tier === tier && x.interval === interval)!;
    const step = (interval === "monthly" ? 30 : 365) * DAY;
    const age = now.getTime() - start.getTime();
    const cycles = how === "ended" ? Math.max(1, Math.floor(age / step)) : Math.floor(age / step) + (how === "failing" ? 0 : 1);
    if (cycles < 1) return buy(userId, tier, interval, start, "active");
    const id = randomUUID();
    const end = new Date(start.getTime() + cycles * step);
    const status: SubscriptionStatus = how === "ended" ? "cancelled" : how === "failing" ? "pending" : "active";
    subs.push({ id, userId, tier, provider: "razorpay", status, planId: p.id, currentStart: new Date(end.getTime() - step), currentEnd: end, cancelAtPeriodEnd: how === "ending", razorpaySubscriptionId: `sub_demo_${id.slice(0, 8)}`, createdAt: start, updatedAt: start });
    const method = pick(["upi", "upi", "upi", "card", "netbanking"]);
    for (let i = 0; i < cycles; i++) {
      payments.push({ userId, subscriptionId: id, razorpayPaymentId: `pay_demo_${id.slice(0, 8)}_${i}`, amountPaise: p.amountPaise, status: "captured", method, paidAt: new Date(start.getTime() + i * step) });
    }
    if (how === "failing") payments.push({ userId, subscriptionId: id, razorpayPaymentId: `pay_demo_${id.slice(0, 8)}_f`, amountPaise: p.amountPaise, status: "failed", method, paidAt: new Date(end.getTime() + 3600e3) });
    if (end > now || how === "failing") tierOf.set(userId, tier);
  };
  buy(me.id, "pro", "monthly", ago(74), "active");
  let failing = 0;
  for (const s of students) {
    if (rand() > 0.62) continue; // the rest only have an account
    const days = (now.getTime() - s.createdAt.getTime()) / DAY;
    const start = ago(days * (1 - rand() * 0.15));
    const tier: Tier = pick(["starter", "starter", "starter", "pro", "pro", "pro", "pro", "mentorship"]);
    const r = rand();
    if (days > 45 && r < 0.2) buy(s.id, tier, "monthly", start, "ended");
    else if (days > 32 && r < 0.27 && failing < 3) {
      failing++;
      // The renewal was due yesterday or the day before
      buy(s.id, tier, "monthly", ago(30 * Math.floor(days / 30) + 1), "failing");
    } else buy(s.id, tier, rand() < 0.22 ? "yearly" : "monthly", start, r > 0.92 ? "ending" : "active");
  }
  const invited = students.filter((s) => !tierOf.has(s.id) && !subs.some((x) => x.userId === s.id)).slice(0, 7);
  invited.forEach((s, i) => {
    subs.push({ userId: s.id, tier: i % 3 ? "pro" : "starter", provider: "manual", status: "active", currentStart: ago(20), currentEnd: i < 2 ? ago(-4 - i) : i < 5 ? ago(-60 - i * 9) : null, note: ["Scholarship", "Friend", "Refund", "Scholarship", "Workshop winner", "Family", "Family"][i], grantedBy: admin.id, createdAt: ago(20) });
    tierOf.set(s.id, i % 3 ? "pro" : "starter");
  });
  await insert(subs, (p) => db.insert(subscription).values(p));
  await insert(payments, (p) => db.insert(payment).values(p));

  // ---------------- Progress and notes ----------------
  const progress: (typeof lessonProgress.$inferInsert)[] = [];
  // The test student follows the same course and progress as the sample dashboard in `npm run dev`
  course.lessons.forEach((l, i) => {
    if (l.positionSec > 0) progress.push({ userId: me.id, lessonId: lessons[i]!.id, positionSec: l.positionSec, completedAt: l.completedAt, updatedAt: l.watchedAt! });
  });
  for (const s of students) {
    const tier = tierOf.get(s.id) ?? null;
    const paidBefore = subs.some((x) => x.userId === s.id);
    const open = lessons.filter((l) => l.published && l.videoStatus === "ready" && (l.isFreePreview || ((tier || paidBefore) && tiers.indexOf(modules.find((m) => m.id === l.moduleId)!.minTier) <= tiers.indexOf(tier ?? "starter"))));
    const days = (now.getTime() - s.createdAt.getTime()) / DAY;
    const keen = Math.pow(rand(), 1.3);
    const n = Math.min(open.length, Math.round(tier ? 1 + keen * Math.min(open.length, days * 1.1) : rand() * 3));
    // Some students stopped weeks ago, most watched in the last days
    const stop = rand() < 0.3 ? rand() * days * 0.8 : rand() * Math.min(days, 6);
    for (let i = 0; i < n; i++) {
      const at = ago(stop + ((n - 1 - i) / Math.max(1, n)) * Math.max(0, days - stop - 0.1) + rand() * 0.05);
      const l = open[i]!;
      const unfinished = i === n - 1 && rand() < 0.6;
      progress.push({ userId: s.id, lessonId: l.id, positionSec: unfinished ? int(40, Math.max(41, Math.round(l.durationSec! * 0.8))) : l.durationSec!, completedAt: unfinished ? null : at, updatedAt: at });
    }
  }
  await insert(progress, (p) => db.insert(lessonProgress).values(p));

  const bySlug = (m: string, l: string) => lessons.find((x) => x.slug === l && x.moduleId === modules.find((y) => y.slug === m)!.id)!;
  await db.insert(lessonNote).values(demoNotes().map((n, i) => ({ userId: me.id, lessonId: bySlug(n.moduleSlug, n.lessonSlug).id, positionSec: n.positionSec, body: n.body, createdAt: ago(3 + i) })));
  await db.insert(announcement).values(demoAnnouncements(now).map((a) => ({ title: a.title, body: a.body, createdAt: a.createdAt, authorId: admin.id })));

  console.log(`Demo ready: ${students.length + 2} students, ${lessons.length} lessons, ${subs.length} plans, ${payments.length} payments.`);
  console.log("Start it with: npm run dev:demo");
  console.log("Log in with password testpass123 as:");
  console.log("  admin-test@example.test    Roshan's side");
  console.log("  student-test@example.test  a student on the Pro plan");
  console.log("  free-test@example.test     a new student without a plan");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
