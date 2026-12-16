import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { formatDuration } from "@/lib/course-meta";
import { ProgressBar, planSummary } from "@/components/learn/LearnUI";

export const metadata: Metadata = { title: "Dashboard" };

const button = "mt-6 inline-flex w-fit rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-soft";

function Card({ label, title, children }: { label: string; title: string; children: React.ReactNode }) {
  return (
    <section data-glow className="flex flex-col rounded-2xl border border-line bg-white/[0.015] p-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">{label}</p>
      <h2 className="mt-4 text-xl font-medium">{title}</h2>
      <div className="mt-2 flex flex-1 flex-col text-sm leading-relaxed text-fg/60">{children}</div>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-14 w-72 max-w-full rounded-lg bg-white/[0.05]" />
      <div className="mt-4 h-4 w-56 rounded bg-white/[0.04]" />
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-52 rounded-2xl border border-line bg-white/[0.015]" />
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:px-10 md:py-16">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const user = await requireUser("/dashboard");
  const { access, modules, lessons } = await getCourse(user.id, user.role === "admin");
  const first = user.name.split(/\s+/)[0] || user.name;
  const plan = planSummary(access);

  const watchable = lessons.filter((l) => l.access === "watch");
  // Most recently watched unfinished lesson, otherwise the first one not done yet
  const resume =
    watchable.filter((l) => !l.completed && l.watchedAt && l.positionSec > 0).sort((a, b) => b.watchedAt!.getTime() - a.watchedAt!.getTime())[0] ??
    watchable.find((l) => !l.completed);
  const done = lessons.filter((l) => l.completed).length;

  return (
    <>
      <h1 className="text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1] tracking-[-0.04em]">
        Welcome, <span className="font-serif font-normal italic tracking-[-0.01em]">{first}.</span>
      </h1>
      <p className="mt-3 text-[15px] text-fg/60">Signed in as {user.email}</p>

      <div className="mt-12 grid gap-4 md:grid-cols-3">
        <Card label="Your plan" title={plan.title}>
          <p>{access.tier ? plan.detail : "Choose a plan to unlock the full course library."}</p>
          {!access.tier && (
            <Link href="/billing" className={button}>
              See plans ↗
            </Link>
          )}
        </Card>

        <Card label="Continue watching" title={resume ? resume.title : lessons.length ? "All caught up" : "Nothing yet"}>
          {resume ? (
            <>
              <p>
                {resume.moduleTitle}
                {resume.positionSec > 0 && resume.durationSec ? ` · ${formatDuration(resume.positionSec)} of ${formatDuration(resume.durationSec)}` : ""}
              </p>
              {resume.positionSec > 0 && resume.durationSec ? (
                <div className="mt-4">
                  <ProgressBar value={resume.positionSec / resume.durationSec} label="Lesson progress" />
                </div>
              ) : null}
              <Link href={resume.href} className={button}>
                {resume.positionSec > 0 ? "Resume" : "Start lesson"}
              </Link>
            </>
          ) : (
            <p>{lessons.length ? "You've finished every lesson you have access to." : "Lessons you start will show up here so you can pick up where you left off."}</p>
          )}
        </Card>

        <Card label="Progress" title={`${done} of ${lessons.length} lessons completed`}>
          {modules.length ? (
            <ul className="mt-3 space-y-3.5">
              {modules.map((m) => {
                const d = m.lessons.filter((l) => l.completed).length;
                return (
                  <li key={m.id}>
                    <div className="mb-1.5 flex justify-between gap-3 text-xs">
                      <span className="truncate text-fg/75">{m.title}</span>
                      <span className="shrink-0 text-muted">
                        {d}/{m.lessons.length}
                      </span>
                    </div>
                    <ProgressBar value={m.lessons.length ? d / m.lessons.length : 0} label={`${m.title} progress`} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>Track your progress through each module as you learn.</p>
          )}
          <Link href="/learn" className="mt-6 text-sm text-accent-soft underline-offset-4 hover:underline">
            Open the course →
          </Link>
        </Card>
      </div>
    </>
  );
}
