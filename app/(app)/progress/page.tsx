import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { formatClock, tierLabels, watchTime } from "@/lib/course-meta";
import { recentNotes, watchedSeconds, weeklyActivity } from "@/lib/dashboard";
import { DEMO, demoCourse, demoNotes } from "@/lib/dashboard-demo";
import { Icon } from "@/components/kit/icons";
import { Card, Empty, Meter, Page, PageSkeleton, Stats } from "@/components/kit/ui";
import WeekBars from "@/components/kit/WeekBars";
import { moduleInfo } from "@/components/learn/course-ui";

export const metadata: Metadata = { title: "My progress" };

const NOTES = 30;

export default function ProgressPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Progress />
    </Suspense>
  );
}

async function Progress() {
  const user = await requireUser("/progress");
  const [real, realNotes] = await Promise.all([getCourse(user.id, user.role === "admin"), recentNotes(user.id, NOTES)]);
  const now = new Date();
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules, lessons } = DEMO ? demoCourse(now) : real;
  const notes = DEMO ? demoNotes() : realNotes;
  const done = lessons.filter((l) => l.completed).length;

  return (
    <Page title="My progress" subtitle="What you've finished, week by week, and every note you've written.">
      <div className="space-y-6">
        <Stats
          items={[
            { label: "Course finished", value: `${lessons.length ? Math.round((done / lessons.length) * 100) : 0}%`, detail: "Of all lessons" },
            { label: "Lessons finished", value: String(done), detail: `Out of ${lessons.length}` },
            { label: "Time watched", value: watchTime(watchedSeconds(lessons)), detail: "Across all lessons" },
          ]}
        />
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <div className="min-w-0 space-y-6">
            <Card id="weeks-h" title="Lessons finished per week">
              <WeekBars series={[{ id: "lessons", label: "Lessons finished", unit: "lessons finished", points: weeklyActivity(lessons, now, 8), empty: "Finish a lesson and your weeks fill in here." }]} height={150} />
            </Card>
            <Card id="modules-h" title="Modules" flush>
              {modules.length === 0 ? (
                <Empty icon="course" title="No modules yet" />
              ) : (
                <ul className="divide-y divide-line">
                  {modules.map((m, i) => {
                    const { total, done: d, state } = moduleInfo(m);
                    return (
                      <li key={m.id}>
                        <Link href={`/learn/${m.slug}`} className="flex items-center gap-4 px-5 py-3 text-[14px] transition-colors hover:bg-surface-2/60">
                          <span className="w-4 text-muted">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate font-medium">{m.title}</span>
                          {state === "locked" ? (
                            <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
                              <Icon name="lock" className="size-3.5" /> {tierLabels[m.minTier]} plan
                            </span>
                          ) : total === 0 ? (
                            <span className="text-[13px] text-muted">Coming soon</span>
                          ) : (
                            <>
                              <Meter value={d / total} className="h-1.5 w-20 sm:w-32" />
                              <span className="w-12 text-right text-[13px] text-muted">
                                {d}/{total}
                              </span>
                            </>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <Card id="notes-h" title="My notes" flush>
            {notes.length === 0 ? (
              <Empty icon="notes" title="No notes yet">
                Notes you write while watching a lesson are collected here.
              </Empty>
            ) : (
              <ul className="divide-y divide-line">
                {notes.map((n) => (
                  <li key={n.id}>
                    <Link href={`/learn/${n.moduleSlug}/${n.lessonSlug}`} className="block px-5 py-4 transition-colors hover:bg-surface-2/60">
                      <span className="flex items-center gap-2 text-[13px] text-muted">
                        <span className="truncate">{n.lessonTitle}</span>
                        {n.positionSec != null && <span className="shrink-0 rounded-md border border-line-strong px-1.5 font-medium text-fg">{formatClock(n.positionSec)}</span>}
                      </span>
                      <span className="mt-1 line-clamp-3 text-[14px] leading-relaxed text-fg/85">{n.body}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {notes.length === NOTES && <p className="border-t border-line px-5 py-3 text-[13px] text-muted">Your newest {NOTES}. Older notes are on their lesson pages.</p>}
          </Card>
        </div>
      </div>
    </Page>
  );
}
