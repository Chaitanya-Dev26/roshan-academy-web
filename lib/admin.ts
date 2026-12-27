import "server-only";
import { cache } from "react";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, max, ne, notInArray, or, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import { announcement, courseModule, lesson, lessonProgress, moduleCover, payment, plan, problem, subscription, user } from "@/db/schema";
import { isLive } from "@/lib/access-rules";
import { stillUrl } from "@/lib/bunny";
import { coverUrl, lessonCoverUrl } from "@/lib/course";
import { bunnyEnabled, isLiveSite, razorpayEnabled, razorpayTestMode } from "@/lib/env";
import { needOf, type Need } from "@/lib/lesson-state";
import { isProblemKind, needsYou, problemKinds, wordsFor } from "@/lib/problem-texts";
import { accessByUser, endsSoon, matches, perMonth, studentFilters, subState, SOON_DAYS, type StudentFilter, type SubState } from "@/lib/subscribers";
import { lastWeeks, perWeek, timeAgo } from "@/lib/weeks";

/**
 * What the admin pages show. Every page calls requireAdmin() before using these: nothing here checks who is asking.
 * Weeks and days are counted in India time.
 */

const DAY = 864e5;

/** Students are every account that isn't an admin (role is empty for normal sign-ups) */
const isStudent = or(isNull(user.role), ne(user.role, "admin"))!;

/** The day in India for a timestamptz column; user.created_at has no zone and is stored in UTC */
const dayOf = (col: typeof payment.paidAt | typeof lessonProgress.completedAt) => sql<string>`to_char(${col} at time zone 'Asia/Kolkata', 'YYYY-MM-DD')`;
const signupDay = sql<string>`to_char(${user.createdAt} at time zone 'UTC' at time zone 'Asia/Kolkata', 'YYYY-MM-DD')`;

/** Every student's subscriptions, with the plan they bought. Small rows, and the access rules need them all. */
const allSubs = cache(async () =>
  db
    .select({
      id: subscription.id,
      userId: subscription.userId,
      name: user.name,
      email: user.email,
      image: user.image,
      tier: subscription.tier,
      provider: subscription.provider,
      status: subscription.status,
      currentStart: subscription.currentStart,
      currentEnd: subscription.currentEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      createdAt: subscription.createdAt,
      updatedAt: subscription.updatedAt,
      planId: subscription.planId,
      planName: plan.name,
      interval: plan.interval,
      amountPaise: plan.amountPaise,
    })
    .from(subscription)
    // Admins don't need a plan, but if one buys a plan to try the payments, it counts: the money is in the numbers too
    .innerJoin(user, and(eq(user.id, subscription.userId), or(isStudent, eq(subscription.provider, "razorpay"))))
    .leftJoin(plan, eq(plan.id, subscription.planId))
    .orderBy(desc(subscription.createdAt)),
);

/** Lessons students can see: published, in a published module */
const liveLesson = and(eq(lesson.published, true), eq(courseModule.published, true));
export const liveLessonCount = cache(async () => {
  const [r] = await db.select({ n: count() }).from(lesson).innerJoin(courseModule, eq(courseModule.id, lesson.moduleId)).where(liveLesson);
  return r!.n;
});

// ---------------- Overview ----------------

const WEEKS = 12;

export async function overview(now: Date) {
  const weeks = lastWeeks(now, WEEKS);
  // Midnight in India on the first Monday
  const from = new Date(`${weeks[0]!.start}T00:00:00+05:30`);
  const ago = (days: number) => new Date(now.getTime() - days * DAY);

  const [subs, [students], [revenue], [active], signups, paid, finished] = await Promise.all([
    allSubs(),
    db.select({ total: count(), fresh: sql<number>`count(*) filter (where ${gte(user.createdAt, ago(7))})`.mapWith(Number) }).from(user).where(isStudent),
    db
      .select({
        last: sum(sql`case when ${gte(payment.paidAt, ago(30))} then ${payment.amountPaise} end`).mapWith(Number),
        before: sum(sql`case when ${payment.paidAt} < ${ago(30).toISOString()}::timestamptz then ${payment.amountPaise} end`).mapWith(Number),
      })
      .from(payment)
      .where(and(eq(payment.status, "captured"), gte(payment.paidAt, ago(60)))),
    db
      .select({ n: sql<number>`count(distinct ${lessonProgress.userId})`.mapWith(Number) })
      .from(lessonProgress)
      .innerJoin(user, and(eq(user.id, lessonProgress.userId), isStudent))
      .where(gte(lessonProgress.updatedAt, ago(7))),
    db.select({ day: signupDay, value: count() }).from(user).where(and(isStudent, gte(user.createdAt, from))).groupBy(signupDay),
    db
      .select({ day: dayOf(payment.paidAt), value: sum(payment.amountPaise).mapWith(Number) })
      .from(payment)
      .where(and(eq(payment.status, "captured"), gte(payment.paidAt, from)))
      .groupBy(dayOf(payment.paidAt)),
    db
      .select({ day: dayOf(lessonProgress.completedAt), value: count() })
      .from(lessonProgress)
      .innerJoin(user, and(eq(user.id, lessonProgress.userId), isStudent))
      .where(gte(lessonProgress.completedAt, from))
      .groupBy(dayOf(lessonProgress.completedAt)),
  ]);

  const access = [...accessByUser(subs, now).values()];
  return {
    students: students!,
    paying: access.filter((a) => a.provider === "razorpay").length,
    given: access.filter((a) => a.provider === "manual").length,
    revenue: { last: revenue?.last ?? 0, before: revenue?.before ?? 0 },
    activeThisWeek: active!.n,
    weeks: { signups: perWeek(weeks, signups), revenue: perWeek(weeks, paid), finished: perWeek(weeks, finished) },
  };
}

export type Todo = {
  key: string;
  title: string;
  detail: string;
  href: string;
  action: string;
  /** Uploads the server only knows as unfinished: not a problem while this browser is still sending them */
  uploads?: string[];
};

/** Things that need the admin, most urgent first. Empty when all is well. */
export async function needsAttention(now: Date): Promise<Todo[]> {
  const [subs, lessons] = await Promise.all([
    allSubs(),
    db
      .select({ id: lesson.id, moduleId: lesson.moduleId, title: lesson.title, moduleTitle: courseModule.title, status: lesson.videoStatus, next: lesson.nextVideoStatus, published: lesson.published, modulePublished: courseModule.published })
      .from(lesson)
      .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
      .orderBy(asc(courseModule.position), asc(lesson.position)),
  ]);
  const todos: Todo[] = [];

  // Problems first. More than three would push everything else off the screen.
  const SHOWN = 3;
  const { list, counts } = await problemsPage({ show: "open", page: 1 });
  for (const p of list.slice(0, SHOWN)) {
    const about = [p.email, p.details.paise && `₹${Math.round(p.details.paise / 100).toLocaleString("en-IN")}`, p.details.plan, timeAgo(p.lastAt, now)];
    todos.push({ key: p.id, title: p.words.title, detail: about.filter(Boolean).join(" · "), href: `/admin/problems#${p.id}`, action: "What to do" });
  }
  if (counts.open > SHOWN) todos.push({ key: "problems", title: `${counts.open - SHOWN} more ${counts.open - SHOWN === 1 ? "problem" : "problems"}`, detail: "Each one says what to do.", href: "/admin/problems", action: "See all" });

  const people = (n: number) => `${n} ${n === 1 ? "student" : "students"}`;
  /** Opens the sub module when there's only one, its module when they're all in the same one, else the list of modules */
  const add = (need: Need, one: string, many: string, detail: string, action: string) => {
    const found = lessons.filter((l) => needOf(l, l.modulePublished) === need && !(need === "failed" && said.has(l.id)));
    const first = found[0];
    if (!first) return;
    const home = `/admin/content/${first.moduleId}`;
    const [href, where] =
      found.length === 1 ? [`${home}/${first.id}`, `“${first.title || "Untitled"}”. `] : found.every((l) => l.moduleId === first.moduleId) ? [home, `In ${first.moduleTitle || "an untitled module"}. `] : ["/admin/content", ""];
    todos.push({ key: need, title: found.length === 1 ? one : `${found.length} ${many}`, detail: where + detail, href, action, ...(need === "stuck" && { uploads: found.map((l) => l.id) }) });
  };

  // A failed video that's already among the problems isn't said twice
  const said = new Set((await db.select({ id: problem.subject }).from(problem).where(and(eq(problem.kind, "video-failed"), isNull(problem.solvedAt)))).map((p) => p.id));

  const problems = subs.filter((s) => s.provider === "razorpay" && subState(s, now) === "problem");
  if (problems.length) todos.push({ key: "pay", title: `Payment failed for ${people(problems.length)}`, detail: "Their renewal didn't go through, so they may lose access.", href: "/admin/subscriptions?show=problem", action: "See who" });

  add("failed", "A video failed", "videos failed", "Upload it again.", "Fix");
  add("stuck", "An upload isn't finished", "uploads aren't finished", "Choose the same file again to continue.", "Continue");
  add("empty", "Live without a video", "sub modules are live without a video", "Students see “Video coming soon”.", "Add video");
  add("ready", "A finished video is still hidden", "finished videos are still hidden", "Students can't see it yet.", "Publish");

  // Hidden modules that have something to show
  const waiting = new Map(lessons.filter((l) => !l.modulePublished && l.status === "ready").map((l) => [l.moduleId, l.moduleTitle || "Untitled module"]));
  const [first] = waiting;
  if (first)
    todos.push({
      key: "hidden",
      title: waiting.size === 1 ? `“${first[1]}” is still hidden` : `${waiting.size} modules are still hidden`,
      detail: `${waiting.size === 1 ? "Its" : "Their"} videos are ready, but students can't see them yet.`,
      href: waiting.size === 1 ? `/admin/content/${first[0]}` : "/admin/content",
      action: "Open",
    });

  const ending = [...accessByUser(subs, now).values()].filter((a) => endsSoon(a, now)).length;
  if (ending) todos.push({ key: "ending", title: `Access ends soon for ${people(ending)}`, detail: `Within the next ${SOON_DAYS} days.`, href: "/admin/students?show=ending", action: "See who" });
  return todos;
}

export type Step = { title: string; detail: string; done: boolean; href: string };

/** The first things to do on a new academy. Null once they're all done, so the card goes away. */
export async function gettingStarted(): Promise<Step[] | null> {
  const [[l], [m], [c], [a]] = await Promise.all([
    db.select({ ready: sql<number>`count(*) filter (where ${lesson.videoStatus} = 'ready')`.mapWith(Number) }).from(lesson),
    db.select({ live: liveLessonSql }).from(lesson).innerJoin(courseModule, eq(courseModule.id, lesson.moduleId)),
    db.select({ n: count() }).from(moduleCover),
    db.select({ n: count() }).from(announcement),
  ]);
  const steps: Step[] = [
    { title: "Upload your first video", detail: bunnyEnabled ? "Open a module and drop your videos in. Each one becomes a sub module." : "Your developer needs to connect the video service first.", done: l!.ready > 0, href: "/admin/content" },
    { title: "Give a module its background picture", detail: "Open the module and choose one at the top.", done: c!.n > 0, href: "/admin/content" },
    { title: "Publish your first module", detail: "Students only see what you publish.", done: m!.live > 0, href: "/admin/content" },
    { title: "Say hello to your students", detail: "Post a first announcement.", done: a!.n > 0, href: "/admin/announcements" },
    { title: "Connect payments", detail: "Needed before anyone can buy a plan. Your developer sets this up with your Razorpay account.", done: razorpayEnabled && !(razorpayTestMode && isLiveSite), href: "/admin/subscriptions" },
  ];
  return steps.every((s) => s.done) ? null : steps;
}
const liveLessonSql = sql<number>`count(*) filter (where ${lesson.published} and ${courseModule.published} and ${lesson.videoStatus} = 'ready')`.mapWith(Number);

export type Activity = { key: string; kind: "joined" | "paid" | "finished"; userId: string; name: string; image: string | null; at: Date; text: string };

/** The newest sign-ups, payments and finished lessons, in one list */
export async function recentActivity(limit: number): Promise<Activity[]> {
  const who = { userId: user.id, name: user.name, image: user.image };
  const [joined, paid, finished] = await Promise.all([
    db.select({ ...who, at: user.createdAt }).from(user).where(isStudent).orderBy(desc(user.createdAt)).limit(limit),
    db
      .select({ ...who, id: payment.id, at: payment.paidAt, amount: payment.amountPaise, planName: plan.name })
      .from(payment)
      .innerJoin(user, eq(user.id, payment.userId))
      .leftJoin(subscription, eq(subscription.id, payment.subscriptionId))
      .leftJoin(plan, eq(plan.id, subscription.planId))
      .where(eq(payment.status, "captured"))
      .orderBy(desc(payment.paidAt))
      .limit(limit),
    db
      .select({ ...who, lessonId: lesson.id, at: sql<Date>`${lessonProgress.completedAt}`.mapWith(lessonProgress.completedAt), title: lesson.title })
      .from(lessonProgress)
      .innerJoin(user, and(eq(user.id, lessonProgress.userId), isStudent))
      .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
      .where(sql`${lessonProgress.completedAt} is not null`)
      .orderBy(desc(lessonProgress.completedAt))
      .limit(limit),
  ]);
  const all: Activity[] = [
    ...joined.map((r) => ({ key: `j${r.userId}`, kind: "joined" as const, ...pick(r), text: "created an account" })),
    ...paid.map((r) => ({ key: `p${r.id}`, kind: "paid" as const, ...pick(r), text: `paid ₹${Math.round(r.amount / 100).toLocaleString("en-IN")}${r.planName ? ` for ${r.planName}` : ""}` })),
    ...finished.map((r) => ({ key: `f${r.userId}${r.lessonId}`, kind: "finished" as const, ...pick(r), text: `finished “${r.title}”` })),
  ];
  return all.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
}
const pick = (r: { userId: string; name: string; image: string | null; at: Date }) => ({ userId: r.userId, name: r.name, image: r.image, at: r.at });

/** Lessons by how many students started them */
export async function topLessons(limit: number) {
  const watched = count(lessonProgress.userId);
  return db
    .select({
      id: lesson.id,
      moduleId: lesson.moduleId,
      title: lesson.title,
      moduleTitle: courseModule.title,
      started: watched,
      finished: sql<number>`count(${lessonProgress.completedAt})`.mapWith(Number),
    })
    .from(lessonProgress)
    .innerJoin(user, and(eq(user.id, lessonProgress.userId), isStudent))
    .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
    .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
    .groupBy(lesson.id, courseModule.id)
    .orderBy(desc(watched), asc(courseModule.position), asc(lesson.position))
    .limit(limit);
}

// ---------------- Students ----------------

export const STUDENTS_PER_PAGE = 25;

/** One page of students, plus how many each filter has (for the current search) */
export async function studentList({ q, filter, page, now }: { q: string; filter: StudentFilter; page: number; now: Date }) {
  // Escape LIKE wildcards so "%" or "_" in a search are matched literally
  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const [found, subs, lessonsLive] = await Promise.all([
    // Only ids here: a few bytes per student, so the filters can use the tested access rules instead of a copy in SQL
    db
      .select({ id: user.id })
      .from(user)
      .where(and(isStudent, q ? or(ilike(user.email, pattern), ilike(user.name, pattern)) : undefined))
      .orderBy(desc(user.createdAt), asc(user.id)),
    allSubs(),
    liveLessonCount(),
  ]);
  const access = accessByUser(subs, now);
  const counts = Object.fromEntries(studentFilters.map((f) => [f, found.filter((u) => matches(f, access.get(u.id), now)).length])) as Record<StudentFilter, number>;

  const pages = Math.max(1, Math.ceil(counts[filter] / STUDENTS_PER_PAGE));
  const at = Math.min(Math.max(1, page), pages);
  const ids = found
    .filter((u) => matches(filter, access.get(u.id), now))
    .slice((at - 1) * STUDENTS_PER_PAGE, at * STUDENTS_PER_PAGE)
    .map((u) => u.id);

  const [people, progress] = ids.length
    ? await Promise.all([
        db.select({ id: user.id, name: user.name, email: user.email, image: user.image, createdAt: user.createdAt }).from(user).where(inArray(user.id, ids)),
        db
          .select({
            userId: lessonProgress.userId,
            done: sql<number>`count(*) filter (where ${lessonProgress.completedAt} is not null and ${lesson.published} and ${courseModule.published})`.mapWith(Number),
            last: max(lessonProgress.updatedAt),
          })
          .from(lessonProgress)
          .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
          .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
          .where(inArray(lessonProgress.userId, ids))
          .groupBy(lessonProgress.userId),
      ])
    : [[], []];
  const rows = ids.flatMap((id) => {
    const p = people.find((u) => u.id === id);
    const w = progress.find((x) => x.userId === id);
    return p ? [{ ...p, access: access.get(id) ?? null, done: w?.done ?? 0, lastWatched: w?.last ?? null }] : [];
  });
  return { rows, counts, page: at, pages, lessonsLive };
}

/** How far one student is in each live module, and the lessons they watched last */
export async function studentProgress(userId: string) {
  const [modules, recent] = await Promise.all([
    db
      .select({
        id: courseModule.id,
        title: courseModule.title,
        lessons: count(lesson.id),
        done: sql<number>`count(${lessonProgress.completedAt})`.mapWith(Number),
      })
      .from(courseModule)
      .innerJoin(lesson, and(eq(lesson.moduleId, courseModule.id), eq(lesson.published, true)))
      .leftJoin(lessonProgress, and(eq(lessonProgress.lessonId, lesson.id), eq(lessonProgress.userId, userId)))
      .where(eq(courseModule.published, true))
      .groupBy(courseModule.id)
      .orderBy(asc(courseModule.position)),
    db
      .select({
        id: lesson.id,
        title: lesson.title,
        moduleTitle: courseModule.title,
        durationSec: lesson.durationSec,
        positionSec: lessonProgress.positionSec,
        completedAt: lessonProgress.completedAt,
        at: lessonProgress.updatedAt,
      })
      .from(lessonProgress)
      .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
      .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
      .where(eq(lessonProgress.userId, userId))
      .orderBy(desc(lessonProgress.updatedAt))
      .limit(5),
  ]);
  return { modules, recent };
}

// ---------------- Subscriptions ----------------

export const subscriberFilters = ["active", "ending", "problem", "ended"] as const;
export type SubscriberFilter = (typeof subscriberFilters)[number];
export const SUBSCRIBERS_PER_PAGE = 20;

export async function subscriptionsPage({ filter, page, now }: { filter: SubscriberFilter; page: number; now: Date }) {
  const [subs, plans] = await Promise.all([allSubs(), db.select().from(plan).orderBy(asc(plan.amountPaise))]);
  const paid = subs.filter((s) => s.provider === "razorpay").map((s) => ({ ...s, state: subState(s, now) }));
  // Everyone whose paid plan lets them watch now, including while a failed renewal is being retried
  const running = paid.filter((s) => isLive(s, now));
  const renewing = paid.filter((s) => s.state === "active" && s.currentEnd && s.currentEnd.getTime() - now.getTime() < SOON_DAYS * DAY);
  const counts = Object.fromEntries(subscriberFilters.map((f) => [f, paid.filter((s) => s.state === f).length])) as Record<SubscriberFilter, number>;

  const pages = Math.max(1, Math.ceil(counts[filter] / SUBSCRIBERS_PER_PAGE));
  const at = Math.min(Math.max(1, page), pages);
  // The next date first for running plans, the newest first for the rest
  const time = (d: Date | null) => d?.getTime() ?? 0;
  const list = paid
    .filter((s) => s.state === (filter satisfies SubState))
    .sort((a, b) => (filter === "active" || filter === "ending" ? time(a.currentEnd) - time(b.currentEnd) : time(b.updatedAt) - time(a.updatedAt)))
    .slice((at - 1) * SUBSCRIBERS_PER_PAGE, at * SUBSCRIBERS_PER_PAGE);

  return {
    list,
    counts,
    page: at,
    pages,
    subscribers: new Set(running.map((s) => s.userId)).size,
    // Only plans that will charge again
    monthly: paid.filter((s) => s.state === "active").reduce((sum_, s) => sum_ + perMonth(s), 0),
    renewing: { n: renewing.length, amount: renewing.reduce((t, s) => t + (s.amountPaise ?? 0), 0) },
    problems: counts.problem,
    plans: plans.filter((p) => p.active).map((p) => ({ ...p, subscribers: running.filter((s) => s.planId === p.id).length })),
  };
}

export const PAYMENTS_PER_PAGE = 25;

export async function paymentList({ page, userId, perPage = PAYMENTS_PER_PAGE }: { page: number; userId?: string; perPage?: number }) {
  const where = userId ? eq(payment.userId, userId) : undefined;
  const [[total], rows] = await Promise.all([
    db.select({ n: count() }).from(payment).where(where),
    db
      .select({ id: payment.id, userId: user.id, name: user.name, image: user.image, amountPaise: payment.amountPaise, status: payment.status, method: payment.method, paidAt: payment.paidAt, planName: plan.name, reference: payment.razorpayPaymentId })
      .from(payment)
      .innerJoin(user, eq(user.id, payment.userId))
      .leftJoin(subscription, eq(subscription.id, payment.subscriptionId))
      .leftJoin(plan, eq(plan.id, subscription.planId))
      .where(where)
      .orderBy(desc(payment.paidAt))
      .limit(perPage)
      .offset((Math.max(1, page) - 1) * perPage),
  ]);
  return { rows, total: total!.n, pages: Math.max(1, Math.ceil(total!.n / perPage)) };
}

// ---------------- Modules ----------------

const inOrder = { modules: [asc(courseModule.position), asc(courseModule.createdAt)], lessons: [asc(lesson.position), asc(lesson.createdAt)] };
const hasCover = { cover: { columns: { updatedAt: true } } } as const;

/** Opened with "New module" and left empty: used again next time, and shown nowhere until then */
export const isBlankModule = (m: { title: string; description: string; outcomes: string; about: string; requirements: string; audience: string; cover: unknown; lessons: unknown[] }) =>
  !(m.title || m.description || m.outcomes || m.about || m.requirements || m.audience || m.cover || m.lessons.length);

/** The cards on the Modules page, hidden ones included, in course order */
export async function moduleCards() {
  const rows = await db.query.courseModule.findMany({
    orderBy: inOrder.modules,
    with: {
      ...hasCover,
      lessons: { orderBy: inOrder.lessons, columns: { id: true, title: true, videoStatus: true, nextVideoStatus: true, durationSec: true, published: true, thumbnailUrl: true }, with: hasCover },
    },
  });
  return rows
    .filter((m) => !isBlankModule(m))
    .map((m) => {
      // Once it's live, everything counts what students see
      const counted = m.published ? m.lessons.filter((l) => l.published) : m.lessons;
      const first = counted.find((l) => l.cover || l.thumbnailUrl);
      return {
        id: m.id,
        slug: m.slug,
        title: m.title,
        description: m.description,
        minTier: m.minTier,
        published: m.published,
        /** Its own picture, and what students see on the card without one */
        picture: m.cover ? coverUrl(m.id, m.cover.updatedAt) : null,
        fallback: first ? (first.cover ? lessonCoverUrl(first.id, first.cover.updatedAt) : stillUrl(first.thumbnailUrl)) : null,
        lessons: m.lessons.length,
        shown: counted.length,
        durationSec: counted.reduce((n, l) => n + (l.durationSec ?? 0), 0),
        /** The sub modules that need the admin */
        needy: m.lessons.map((l) => ({ id: l.id, title: l.title, published: l.published, status: l.videoStatus, next: l.nextVideoStatus })).filter((l) => needOf(l, m.published)),
      };
    });
}
export type ModuleCard = Awaited<ReturnType<typeof moduleCards>>[number];

/** Everything the module editor shows and changes, or null when there's no such module */
export async function moduleForEditing(moduleId: string) {
  const [m, all] = await Promise.all([
    db.query.courseModule.findFirst({
      where: eq(courseModule.id, moduleId),
      with: {
        ...hasCover,
        lessons: { orderBy: inOrder.lessons, with: { ...hasCover, resources: { columns: { id: true, title: true, url: true }, orderBy: (r) => [asc(r.createdAt)] } } },
      },
    }),
    db.select({ id: courseModule.id, title: courseModule.title, published: courseModule.published }).from(courseModule).orderBy(...inOrder.modules),
  ]);
  if (!m) return null;
  const at = all.findIndex((x) => x.id === m.id);
  return {
    id: m.id,
    slug: m.slug,
    title: m.title,
    description: m.description,
    outcomes: m.outcomes,
    about: m.about,
    requirements: m.requirements,
    audience: m.audience,
    minTier: m.minTier,
    published: m.published,
    picture: m.cover ? coverUrl(m.id, m.cover.updatedAt) : null,
    /** Its number for students, or the one it will get, and how many modules they'll see then */
    number: all.slice(0, at).filter((x) => x.published).length + 1,
    total: all.filter((x) => x.published || x.id === m.id).length,
    /** Where a sub module can move to */
    others: all.filter((x) => x.id !== m.id && x.title),
    lessons: m.lessons.map((l) => ({
      id: l.id,
      slug: l.slug,
      title: l.title,
      description: l.description,
      durationSec: l.durationSec,
      status: l.videoStatus,
      videoId: l.bunnyVideoId,
      /** A new video on its way to replace this one */
      next: l.nextVideoStatus,
      published: l.published,
      isFreePreview: l.isFreePreview,
      picture: l.cover ? lessonCoverUrl(l.id, l.cover.updatedAt) : null,
      pictureSmall: l.cover ? lessonCoverUrl(l.id, l.cover.updatedAt, true) : null,
      /** A frame from the video, used when there's no picture */
      still: stillUrl(l.thumbnailUrl),
      resources: l.resources,
    })),
  };
}
export type EditorModule = NonNullable<Awaited<ReturnType<typeof moduleForEditing>>>;
export type EditorLesson = EditorModule["lessons"][number];

// ---------------- Problems ----------------

/** "open" needs someone, "info" is good to know, "solved" is over */
export const problemFilters = ["open", "info", "solved"] as const;
export type ProblemFilter = (typeof problemFilters)[number];
const PROBLEMS_PER_PAGE = 20;
const urgent = problemKinds.filter(needsYou);

export async function problemsPage({ show, page, userId }: { show: ProblemFilter; page: number; userId?: string }) {
  const is = {
    open: and(isNull(problem.solvedAt), inArray(problem.kind, urgent)),
    info: and(isNull(problem.solvedAt), notInArray(problem.kind, urgent)),
    solved: isNotNull(problem.solvedAt),
  };
  const mine = userId ? eq(problem.userId, userId) : undefined;
  const [c] = await db
    .select({ open: sql<number>`count(*) filter (where ${is.open})`.mapWith(Number), info: sql<number>`count(*) filter (where ${is.info})`.mapWith(Number), solved: sql<number>`count(*) filter (where ${is.solved})`.mapWith(Number) })
    .from(problem)
    .where(mine);
  const counts = c!;
  const pages = Math.max(1, Math.ceil(counts[show] / PROBLEMS_PER_PAGE));
  const at = Math.min(Math.max(1, page), pages);
  const rows = await db
    .select({ p: problem, name: user.name, email: user.email, image: user.image })
    .from(problem)
    .leftJoin(user, eq(user.id, problem.userId))
    .where(and(is[show], mine))
    .orderBy(desc(show === "solved" ? problem.solvedAt : problem.lastAt))
    .limit(PROBLEMS_PER_PAGE)
    .offset((at - 1) * PROBLEMS_PER_PAGE);
  // A kind that a later version of the site doesn't have any more has no words
  const list = rows.flatMap(({ p, ...who }) => (isProblemKind(p.kind) ? [{ ...p, ...who, words: wordsFor(p.kind, p.details, who.name) }] : []));
  return { list, counts, page: at, pages };
}
export type ProblemItem = Awaited<ReturnType<typeof problemsPage>>["list"][number];
