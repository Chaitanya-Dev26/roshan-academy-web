import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { courseModule } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { bunnyEnabled, razorpayEnabled } from "@/lib/env";
import { gettingStarted, needsAttention, overview, recentActivity, topLessons, type Step, type Todo } from "@/lib/admin";
import { timeAgo } from "@/lib/weeks";
import UploadButton from "@/components/admin/UploadButton";
import { Icon } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";
import { Card, CardLink, Empty, Meter, Page, PageSkeleton, Person, Stats, StatusMark } from "@/components/kit/ui";
import WeekBars from "@/components/kit/WeekBars";

export const metadata: Metadata = { title: "Overview" };

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton aside />}>
      <Overview />
    </Suspense>
  );
}

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
const num = (n: number) => n.toLocaleString("en-IN");

async function Overview() {
  // Checked here, next to the data, so it runs on every request and navigation
  await requireAdmin();
  const now = new Date();
  const [o, todos, steps, activity, lessons, modules] = await Promise.all([
    overview(now),
    needsAttention(now),
    gettingStarted(),
    recentActivity(8),
    topLessons(5),
    db.select({ id: courseModule.id, title: courseModule.title }).from(courseModule).orderBy(asc(courseModule.position)),
  ]);

  const { last, before } = o.revenue;
  const change = before > 0 ? Math.round(((last - before) / before) * 100) : null;
  const most = Math.max(1, ...lessons.map((l) => l.started));

  return (
    <Page title="Overview" subtitle="How your academy is doing." actions={<UploadButton modules={modules} enabled={bunnyEnabled} />}>
      <div className="space-y-6">
        {steps && <GettingStarted steps={steps} />}

        <Stats
          items={[
            { label: "Paying students", value: num(o.paying), detail: o.given ? `${num(o.given)} more with free access` : "On a plan they pay for", href: "/admin/students?show=paying" },
            {
              label: "Revenue, last 30 days",
              value: inr(last),
              detail: change === null ? (razorpayEnabled ? "Nothing in the 30 days before" : "Payments aren't connected yet") : change === 0 ? "Same as the 30 days before" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than the 30 days before`,
              href: "/admin/subscriptions/payments",
            },
            { label: "Students", value: num(o.students.total), detail: `${num(o.students.fresh)} joined this week`, href: "/admin/students" },
            { label: "Watched this week", value: num(o.activeThisWeek), detail: o.students.total ? `${Math.round((o.activeThisWeek / o.students.total) * 100)}% of all students` : "Students who opened a lesson" },
          ]}
        />

        {/* Two columns that fill up on their own, so a long list on one side leaves no hole on the other */}
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
          <Card id="weeks-h" title="Last 12 weeks">
            <WeekBars
              series={[
                { id: "signups", label: "Sign-ups", unit: "sign-ups", points: o.weeks.signups, empty: "No sign-ups in these weeks." },
                { id: "revenue", label: "Revenue", unit: "", format: "inr", points: o.weeks.revenue, empty: "No payments in these weeks." },
                { id: "finished", label: "Lessons finished", unit: "lessons finished", points: o.weeks.finished, empty: "No lessons finished in these weeks." },
              ]}
            />
          </Card>

          <Card id="latest-h" title="Latest activity" flush>
            {activity.length === 0 ? (
              <Empty icon="students" title="Nothing yet">
                Sign-ups, payments and finished lessons show up here.
              </Empty>
            ) : (
              <ul className="divide-y divide-line">
                {activity.map((a) => (
                  <li key={a.key}>
                    <Link href={`/admin/students/${a.userId}`} className="flex items-center gap-3 px-5 py-3 text-[14px] transition-colors hover:bg-surface-2/60">
                      <Person name={a.name} image={a.image} />
                      <span className="min-w-0 flex-1 leading-snug">
                        <span className="font-medium">{a.name}</span> <span className="text-fg/75">{a.text}</span>
                      </span>
                      <time dateTime={a.at.toISOString()} className="shrink-0 text-[13px] text-muted">
                        {timeAgo(a.at, now)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          </div>
          <div className="min-w-0 space-y-6 max-xl:-order-1">
          <NeedsAttention todos={todos} />

          <Card id="top-h" title="Most watched lessons" actions={<CardLink href="/admin/content">All content</CardLink>} flush>
            {lessons.length === 0 ? (
              <Empty icon="video" title="No views yet">
                Once students start watching, their favourite lessons are listed here.
              </Empty>
            ) : (
              <ol className="divide-y divide-line">
                {lessons.map((l) => (
                  <li key={l.id}>
                    <Link href={`/admin/content/${l.moduleId}/${l.id}`} className="block px-5 py-3 transition-colors hover:bg-surface-2/60">
                      <span className="flex items-baseline justify-between gap-4 text-[14px]">
                        <span className="min-w-0 truncate font-medium">{l.title}</span>
                        <span className="shrink-0 text-[13px] text-muted">
                          {num(l.started)} {l.started === 1 ? "student" : "students"}
                        </span>
                      </span>
                      <Meter value={l.started / most} className="mt-2 h-1" />
                      <span className="mt-1.5 block text-[13px] text-muted">{Math.round((l.finished / l.started) * 100)}% finished it</span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          </div>
        </div>
      </div>
    </Page>
  );
}

function NeedsAttention({ todos }: { todos: Todo[] }) {
  return (
    <Card id="todo-h" title="Needs your attention" flush>
      {todos.length === 0 ? (
        <Empty icon="check" title="All clear">
          Failed payments, unfinished uploads and lessons to publish show up here.
        </Empty>
      ) : (
        <ul className="divide-y divide-line">
          {todos.map((t) => (
            <li key={t.key}>
              <Link href={t.href} className="group flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2/60">
                <span className="mt-[3px]">
                  <StatusMark state="alert" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium leading-snug">{t.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{t.detail}</span>
                </span>
                <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-fg/70 group-hover:text-fg">
                  {t.action} <Icon name="right" className="size-3" stroke={1.6} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** What's still to do on a new academy. Finished steps only count towards the bar. */
function GettingStarted({ steps }: { steps: Step[] }) {
  const left = steps.filter((s) => !s.done);
  const done = steps.length - left.length;
  return (
    <Card id="start-h" title="Getting started" description={`${done} of ${steps.length} steps done`} actions={<Meter value={done / steps.length} label="Setup progress" className="h-1.5 w-32" />} flush>
      <ol className="divide-y divide-line">
        {left.map((s, i) => (
          <li key={s.title} className="flex items-center gap-4 px-5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium">{s.title}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{s.detail}</span>
            </span>
            <Link href={s.href} className={button(i === 0 ? "primary" : "secondary", "sm")}>
              Open<span className="sr-only">: {s.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}
