/**
 * MOCK DATA for previewing the student dashboard with a full course. Nothing here is saved anywhere.
 * To remove: delete this file and app/(app)/learn/demo-actions.ts, then every line that mentions DEMO
 * (app/(app)/dashboard/page.tsx, app/(app)/progress/page.tsx, app/(app)/learn/page.tsx,
 * app/(app)/learn/[moduleSlug]/page.tsx, app/(player)/learn/[moduleSlug]/[lessonSlug]/page.tsx,
 * components/app/Bell.tsx).
 */
import type { CourseLesson, CourseModule } from "@/lib/course";
import type { Tier } from "@/lib/course-meta";
import { curriculum } from "@/lib/content";
import { moduleDetails } from "@/lib/module-details";

// On only while developing with `npm run dev`. Never on the live site, and off in `npm run dev:demo`, which uses a
// real (local) database filled with sample students instead, so the admin and student sides match.
export const DEMO = process.env.NODE_ENV === "development" && process.env.SAMPLE_DATA !== "off";

const DAY = 864e5;

const titles: Record<number, string[]> = {
  0: ["How the market works", "Reading a candlestick", "Order types explained", "Timeframes and why they matter", "Your first chart setup", "Bid, ask and the spread"],
  1: ["What price action really is", "Trend or range?", "Drawing support and resistance", "Breakouts and fakeouts", "Pin bars and engulfing candles", "Pullbacks in a trend"],
  2: [
    "Why fewer indicators work better",
    "Moving averages: 20, 50, 200",
    "Volume confirms the move",
    "RSI without the myths",
    "Divergence in practice",
    "Multi-timeframe analysis",
    "Combining structure and indicators",
    "Building a checklist",
    "Case study: RELIANCE daily",
    "Spotting a trend change early",
    "Fibonacci retracements, simply",
    "When indicators disagree",
  ],
  3: ["Why risk comes first", "Position sizing in one formula", "Where to place your stop", "Risk to reward, honestly"],
  4: ["Your trading mindset", "Keeping a trade journal", "Handling a losing streak"],
  5: ["The swing trading playbook", "Intraday setups", "Live trade breakdown #1"],
};

// Module 6 locked behind a higher plan, to show what locked looks like
const minTier: Tier[] = ["starter", "starter", "pro", "pro", "pro", "mentorship"];
const watchTier: Tier = "pro";
const rank: Record<Tier, number> = { starter: 1, pro: 2, mentorship: 3 };

/** A full course with realistic progress: modules 1–2 done, 3 under way, a lesson started in 5, module 6 locked */
export function demoCourse(now: Date): { modules: CourseModule[]; lessons: CourseLesson[] } {
  // Lessons finished per week, oldest first (the last 6 show on the chart; this week last)
  const perWeek = [6, 7, 5, 4, 5, 3, 6, 2, 4, 3];
  const finishDates: Date[] = [];
  // Days since Monday in India, so this week's lessons spread over different days without slipping into last week
  const daysIntoWeek = (new Date(now.getTime() + 5.5 * 3600e3).getUTCDay() + 6) % 7;
  perWeek.forEach((count, w) => {
    const weeksAgo = perWeek.length - 1 - w;
    for (let i = 0; i < count; i++) finishDates.push(new Date(now.getTime() - weeksAgo * 7 * DAY - (i % 2) * 3600e3 - i * 60e3 - (weeksAgo ? 0 : Math.min(i, daysIntoWeek) * DAY)));
  });
  let finished = 0;

  const modules: CourseModule[] = curriculum.modules.map((cm, mi) => {
    const slug = cm.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const locked = rank[minTier[mi]!] > rank[watchTier];
    const lessons: CourseLesson[] = Array.from({ length: cm.lessons }, (_, li) => {
      const title = titles[mi]?.[li] ?? `${cm.topics[li % cm.topics.length]}: part ${Math.floor(li / cm.topics.length) + 1}`;
      const durationSec = 360 + ((mi * 7 + li * 13) % 11) * 60;
      let completedAt: Date | null = null;
      let positionSec = 0;
      let watchedAt: Date | null = null;
      if (mi < 2 || (mi === 2 && li < 9)) {
        completedAt = finishDates[finished++] ?? new Date(now.getTime() - 90 * DAY);
        watchedAt = completedAt;
        positionSec = durationSec;
      }
      // In progress: 3.10 (most recent), 3.12, 5.1
      if (mi === 2 && li === 9) [positionSec, watchedAt] = [Math.round(durationSec * 0.62), new Date(now.getTime() - 2 * 3600e3)];
      if (mi === 2 && li === 11) [positionSec, watchedAt] = [Math.round(durationSec * 0.3), new Date(now.getTime() - DAY)];
      if (mi === 4 && li === 0) [positionSec, watchedAt] = [Math.round(durationSec * 0.18), new Date(now.getTime() - 3 * DAY)];
      return {
        id: `demo-${mi}-${li}`,
        slug: `lesson-${li + 1}`,
        title,
        description:
          mi === 2 && li === 9
            ? "Trends rarely flip in one candle. In this lesson we look at the three signs that show up before most trend changes: a failed higher high, a break of the last higher low, and volume that stops supporting the move. We'll mark each one on real charts, then turn them into a short checklist you can use before every trade."
            : `${cm.desc} This lesson covers ${title.toLowerCase()}, with examples on real charts.`,
        href: `/learn/${slug}/lesson-${li + 1}`,
        durationSec,
        thumbnailUrl: null,
        thumbnailSmallUrl: null,
        bunnyVideoId: null,
        videoStatus: "ready",
        isFreePreview: false,
        published: true,
        access: locked ? "locked" : "watch",
        positionSec,
        completed: Boolean(completedAt),
        completedAt,
        watchedAt,
        moduleId: `demo-${mi}`,
        moduleTitle: cm.title,
      };
    });
    const texts = moduleDetails[slug];
    return {
      id: `demo-${mi}`,
      slug,
      title: cm.title,
      description: cm.desc,
      outcomes: texts?.learn ?? [],
      about: texts?.about ?? [],
      requirements: texts?.before ?? [],
      audience: texts?.audience ?? [],
      pictureUrl: null,
      coverUrl: null,
      minTier: minTier[mi]!,
      published: true,
      lessons,
    };
  });
  return { modules, lessons: modules.flatMap((m) => m.lessons) };
}

export function demoAnnouncements(now: Date) {
  return [
    {
      id: "demo-a1",
      title: "Live Q&A this Saturday, 7 pm",
      body: "We'll go through your questions on Module 3. Bring one chart you're unsure about and we'll read it together.",
      createdAt: new Date(now.getTime() - 5 * 3600e3),
    },
    {
      id: "demo-a2",
      title: "New lessons in Technical Analysis",
      body: "Three new lessons on Fibonacci retracements and when indicators disagree are now up.",
      createdAt: new Date(now.getTime() - 3 * DAY),
    },
    {
      id: "demo-a3",
      title: "Holiday schedule",
      body: "Markets are closed on Friday. A good day to catch up on your journal.",
      createdAt: new Date(now.getTime() - 9 * DAY),
    },
  ];
}

export function demoNotes() {
  return [
    {
      id: "demo-n1",
      body: "Only trust RSI divergence when price is at a level I already marked. On its own it's noise.",
      positionSec: 312,
      lessonTitle: "Divergence in practice",
      lessonSlug: "lesson-5",
      moduleSlug: "technical-analysis",
    },
    {
      id: "demo-n2",
      body: "Volume should expand on the breakout candle. If it doesn't, wait for the retest.",
      positionSec: 148,
      lessonTitle: "Volume confirms the move",
      lessonSlug: "lesson-3",
      moduleSlug: "technical-analysis",
    },
  ];
}

/** Notes on a lesson, for the lesson page */
export function demoLessonNotes(now: Date) {
  return [
    { id: "demo-ln1", body: "A failed higher high is the first warning, not the signal. Wait for the higher low to break.", positionSec: 96, createdAt: new Date(now.getTime() - 2 * DAY) },
    { id: "demo-ln2", body: "Volume drying up on the last push = buyers losing interest.", positionSec: 241, createdAt: new Date(now.getTime() - 2 * 3600e3) },
  ];
}

/** Downloads on a lesson, for the lesson page */
export function demoResources() {
  return [
    { id: "demo-r1", title: "Trend change checklist (PDF)", url: "#" },
    { id: "demo-r2", title: "Chart template for TradingView", url: "#" },
  ];
}
