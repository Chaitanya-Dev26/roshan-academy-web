import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { lessonNote, lessonResource } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { getCourse, type CourseLesson } from "@/lib/course";
import { bunnyEnabled } from "@/lib/env";
import { embedUrl } from "@/lib/bunny";
import {
  dateFmt,
  tierLabels,
  WATERMARK_VIDEOS,
  type Tier,
} from "@/lib/course-meta";
import { mentor } from "@/lib/content";
import {
  DEMO,
  demoCourse,
  demoLessonNotes,
  demoResources,
} from "@/lib/dashboard-demo";
import { LessonPlayer } from "@/components/learn/LessonPlayer";
import { lessonNumber } from "@/components/learn/LearnUI";
import Avatar, { mentorPhoto } from "@/components/landing-v2/Avatar";
import {
  ArrowRight,
  Check,
  LessonArt,
  Lock,
  PlayIcon,
  Ring,
  card,
} from "@/components/dashboard/DashboardUI";
import CourseContents from "@/components/learn/light/CourseContents";
import LessonTabs from "@/components/learn/light/LessonTabs";
import {
  ActionPill,
  NoteForm,
  NoteTime,
} from "@/components/learn/light/LessonControls";
import PlayerFrame from "@/components/learn/light/PlayerFrame";
import { hours } from "@/components/learn/light/time";
import Logo from "@/components/landing-v2/Logo";
import UserMenu from "@/components/app/UserMenu";
import {
  addNote,
  completeAndNext,
  deleteNote,
  setLessonComplete,
} from "@/app/(app)/learn/actions";
import { demoNoop, demoNote } from "@/app/(app)/learn/demo-actions";

export const metadata: Metadata = { title: "Lesson" };

export default function LessonPage({
  params,
}: PageProps<"/learn/[moduleSlug]/[lessonSlug]">) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <Lesson params={params} />
    </Suspense>
  );
}

function LessonSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-16 border-b border-line" />
      <div className="animate-pulse lg:flex">
        <div className="min-w-0 flex-1">
          <div className="bg-[#0b1230]">
            <div className="mx-auto aspect-video lg:max-w-[calc((100svh-11rem)*16/9)]" />
          </div>
          <div className="m-6 h-8 w-80 max-w-full rounded-lg bg-surface-2" />
        </div>
        <div className="hidden w-[340px] border-l border-line lg:block xl:w-[380px]" />
      </div>
    </div>
  );
}

/** Resume from the saved position, unless the lesson was finished or barely started / nearly over (90%, same as "completed") */
function resumeAt(l: CourseLesson) {
  if (l.completed || l.positionSec < 3) return 0;
  if (l.durationSec && l.positionSec >= l.durationSec * 0.9) return 0;
  return l.positionSec;
}

async function Lesson({
  params,
}: {
  params: Promise<{ moduleSlug: string; lessonSlug: string }>;
}) {
  const { moduleSlug, lessonSlug } = await params;
  const user = await requireUser(
    `/learn/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(lessonSlug)}`,
  );
  const now = new Date();
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const { modules, lessons } = DEMO
    ? demoCourse(now)
    : await getCourse(user.id, user.role === "admin");

  const mod = modules.find((m) => m.slug === moduleSlug);
  const l = mod?.lessons.find((x) => x.slug === lessonSlug);
  if (!mod || !l) notFound();

  const at = lessons.findIndex((x) => x.id === l.id);
  const prev = lessons[at - 1];
  const next = lessons[at + 1];
  const canWatch = l.access === "watch";
  const playable =
    canWatch && l.videoStatus === "ready" && l.bunnyVideoId && bunnyEnabled;

  // Downloads and notes only for students who can watch: they'd unlock paid material otherwise
  const [resources, notes] = DEMO
    ? [demoResources(), demoLessonNotes(now)]
    : canWatch
      ? await Promise.all([
          db
            .select({
              id: lessonResource.id,
              title: lessonResource.title,
              url: lessonResource.url,
            })
            .from(lessonResource)
            .where(eq(lessonResource.lessonId, l.id))
            .orderBy(asc(lessonResource.createdAt)),
          // Timestamped notes first, in video order; then notes written without a video
          db
            .select({
              id: lessonNote.id,
              body: lessonNote.body,
              positionSec: lessonNote.positionSec,
              createdAt: lessonNote.createdAt,
            })
            .from(lessonNote)
            .where(
              and(
                eq(lessonNote.userId, user.id),
                eq(lessonNote.lessonId, l.id),
              ),
            )
            .orderBy(
              sql`${lessonNote.positionSec} asc nulls last`,
              asc(lessonNote.createdAt),
            ),
        ])
      : [[], []];

  const actions = DEMO
    ? {
        complete: demoNoop,
        undo: demoNoop,
        completeNext: demoNoop,
        note: demoNote.bind(null, l.id),
        remove: () => demoNoop,
      }
    : {
        complete: setLessonComplete.bind(null, l.id, true),
        undo: setLessonComplete.bind(null, l.id, false),
        completeNext: completeAndNext.bind(null, l.id),
        note: addNote.bind(null, l.id),
        remove: (id: string) => deleteNote.bind(null, id),
      };

  const mi = modules.indexOf(mod);
  const li = mod.lessons.indexOf(l);
  const number = lessonNumber(mi, li);
  const done = lessons.filter((x) => x.completed).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;

  const contents = <CourseContents modules={modules} currentId={l.id} />;
  const finished = lessons.length > 0 && done === lessons.length;

  const video = playable ? (
              <LessonPlayer
                key={l.id}
                src={embedUrl(l.bunnyVideoId!, { startSec: resumeAt(l) }).src}
                lessonId={l.id}
                title={l.title}
                completed={l.completed}
                watermark={
                  WATERMARK_VIDEOS && user.role !== "admin"
                    ? user.email
                    : undefined
                }
              />
            ) : !canWatch ? (
              <Locked minTier={mod.minTier} lesson={l} number={number} />
            ) : (
              <Poster lesson={l} number={number}>
                <span className="grid size-16 place-items-center rounded-full bg-white/95 text-accent shadow-[0_10px_30px_-6px_rgba(0,0,0,0.5)]">
                  <PlayIcon className="ml-1 size-6" />
                </span>
                <p className="mt-4 text-[15px] font-medium text-white">
                  {DEMO
                    ? "Demo lesson: the video plays here"
                    : "Video coming soon"}
                </p>
                {!DEMO && (
                  <p className="mt-1 text-[13px] text-white/65">
                    This lesson&apos;s video is still being prepared.
                  </p>
                )}
              </Poster>
            );

  return (
    <>
      <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-line bg-white px-4 sm:gap-5 sm:px-6">
        <span className="hidden sm:block">
          <Logo href="/dashboard" />
        </span>
        <span className="hidden h-6 w-px bg-line-strong sm:block" aria-hidden />
        <Link
          href={`/learn/${mod.slug}`}
          className="group flex min-w-0 items-center gap-2 text-[15px] font-medium transition-colors hover:text-accent"
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            className="size-4 shrink-0"
            aria-hidden
          >
            <path d="M10 3.5 5.5 8l4.5 4.5" />
          </svg>
          <span className="truncate">
            <span className="sr-only">Back to </span>
            Module {mi + 1}: {mod.title}
          </span>
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-5">
          <Link
            href="/progress"
            className="flex items-center gap-2.5 text-[14px] font-medium transition-colors hover:text-accent"
          >
            <Ring value={lessons.length ? done / lessons.length : 0}>
              {finished ? <Check className="size-3.5" /> : <span className="text-[11px]">{pct}%</span>}
            </Ring>
            <span className="max-md:sr-only">Your progress</span>
          </Link>
          <UserMenu variant="compact" light />
        </div>
      </header>

      <PlayerFrame video={video} contents={contents}>
        <div className="px-4 pb-16 pt-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between xl:gap-8">
            <div className="min-w-0">
              <h1 className="v2-display text-[22px] font-semibold leading-[1.2] sm:text-[26px]">
                {l.title}
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[14px] text-muted">
                <span>
                  Lesson {number}
                  {l.durationSec ? ` · ${hours(l.durationSec)}` : ""}
                </span>
                {l.completed && (
                  <span className="inline-flex items-center gap-1 font-medium text-up">
                    <Check className="size-3.5" /> Completed
                  </span>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {prev && (
                <StepLink href={prev.href} dir="prev" title={prev.title} />
              )}
              {next && (
                <StepLink href={next.href} dir="next" title={next.title} />
              )}
              {canWatch &&
                (l.completed ? (
                  <ActionPill action={actions.undo}>Mark as not done</ActionPill>
                ) : next ? (
                  <>
                    <span className="hidden sm:block">
                      <ActionPill action={actions.complete}>
                        <Check className="size-4" /> Mark complete
                      </ActionPill>
                    </span>
                    <ActionPill action={actions.completeNext} variant="primary">
                      Complete &amp; next
                    </ActionPill>
                  </>
                ) : (
                  <ActionPill action={actions.complete} variant="primary">
                    <Check className="size-4" /> Mark complete
                  </ActionPill>
                ))}
            </div>
          </div>

          <div className="mt-5">
            <LessonTabs
              panels={[
                {
                  id: "overview",
                  label: "Overview",
                  content: (
                    <div className="space-y-6">
                      {l.description ? (
                        <p className="max-w-3xl whitespace-pre-line text-[15px] leading-[1.75] text-fg/80">
                          {l.description}
                        </p>
                      ) : (
                        <p className="text-[15px] text-muted">
                          No description for this lesson yet.
                        </p>
                      )}
                      <div
                        className={`${card} flex max-w-3xl items-start gap-4 p-5`}
                      >
                        <Avatar
                          name={mentor.name}
                          src={mentorPhoto}
                          className="size-12 text-[14px]"
                        />
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium text-accent">
                            Your mentor
                          </p>
                          <p className="text-[15px] font-semibold">
                            {mentor.name}
                          </p>
                          <p className="text-[13px] text-muted">
                            {mentor.role}
                          </p>
                          <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-fg/70">
                            {mentor.paragraph}
                          </p>
                        </div>
                      </div>
                    </div>
                  ),
                },
                ...(canWatch
                  ? [
                      {
                        id: "notes",
                        label: "Notes",
                        count: notes.length,
                        content: (
                          <div className="max-w-3xl space-y-4">
                            <NoteForm action={actions.note} />
                            {notes.length > 0 ? (
                              <ul className="space-y-2">
                                {notes.map((n) => (
                                  <li
                                    key={n.id}
                                    className={`${card} flex items-start gap-3 p-4`}
                                  >
                                    {n.positionSec !== null ? (
                                      <NoteTime sec={n.positionSec} />
                                    ) : null}
                                    <p className="min-w-0 flex-1 whitespace-pre-line break-words pt-0.5 text-[14px] leading-relaxed text-fg/85">
                                      {n.body}
                                    </p>
                                    <span className="hidden shrink-0 pt-1 text-[12px] text-muted sm:block">
                                      {dateFmt.format(n.createdAt)}
                                    </span>
                                    <ActionPill
                                      action={actions.remove(n.id)}
                                      variant="icon"
                                      label="Delete note"
                                      confirm="Delete this note?"
                                    >
                                      <svg
                                        viewBox="0 0 16 16"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        className="size-4"
                                        aria-hidden
                                      >
                                        <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5" />
                                      </svg>
                                    </ActionPill>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                            <p className="text-[12px] text-muted">
                              Only you can see your notes. Click a time to play
                              the video from there.
                            </p>
                          </div>
                        ),
                      },
                      {
                        id: "resources",
                        label: "Resources",
                        count: resources.length,
                        content: resources.length ? (
                          <ul className="grid max-w-3xl gap-3 sm:grid-cols-2">
                            {resources.map((r) => (
                              <li key={r.id}>
                                <a
                                  href={r.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`${card} group flex items-center gap-3 p-4 transition-colors hover:border-line-strong`}
                                >
                                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/[0.08] text-accent">
                                    <svg
                                      viewBox="0 0 16 16"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="1.4"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      className="size-5"
                                      aria-hidden
                                    >
                                      <path d="M9 2.5H4.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V6L9 2.5Z" />
                                      <path d="M9 2.5V6h3.5M8 8.5v3M6.5 10 8 11.5 9.5 10" />
                                    </svg>
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[14px] font-medium">
                                      {r.title}
                                    </span>
                                    <span className="block text-[12px] text-muted">
                                      Opens in a new tab
                                    </span>
                                  </span>
                                  <ArrowRight className="size-4 text-fg/35 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                                </a>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[15px] text-muted">
                            No downloads for this lesson.
                          </p>
                        ),
                      },
                    ]
                  : []),
                {
                  id: "contents",
                  label: "Contents",
                  phoneOnly: true,
                  content: (
                    <div className="-mx-4 -mt-6 sm:-mx-6">{contents}</div>
                  ),
                },
              ]}
            />
          </div>
        </div>
      </PlayerFrame>
    </>
  );
}

/** The video area when there's no video to play: the thumbnail (or drawn chart) with a message over it */
function Poster({
  lesson,
  number,
  children,
  dim = false,
}: {
  lesson: CourseLesson;
  number: string;
  children: React.ReactNode;
  dim?: boolean;
}) {
  return (
    <div className="relative aspect-video overflow-hidden bg-[#0b1230]">
      {lesson.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- video thumbnail from the CDN, purely decorative
        <img
          src={lesson.thumbnailUrl}
          alt=""
          className={`absolute inset-0 size-full object-cover ${dim ? "scale-110 blur-xl" : ""}`}
        />
      ) : (
        <LessonArt number={dim ? null : number} seed={lesson.id} />
      )}
      <div
        className={`absolute inset-0 ${dim ? "bg-[#0b1230]/70" : "bg-gradient-to-t from-[#0b1230]/80 via-[#0b1230]/20 to-transparent"}`}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        {children}
      </div>
    </div>
  );
}

function Locked({
  minTier,
  lesson,
  number,
}: {
  minTier: Tier;
  lesson: CourseLesson;
  number: string;
}) {
  return (
    <Poster lesson={lesson} number={number} dim>
      <span className="grid size-14 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/20">
        <Lock className="size-6" />
      </span>
      <p className="v2-display mt-4 text-[22px] font-semibold text-white">
        This lesson is in the {tierLabels[minTier]} plan
      </p>
      <p className="mt-1 text-[14px] text-white/65">
        Choose a plan to unlock it and the rest of the module.
      </p>
      <Link
        href="/billing"
        className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-[#0b1230] transition-colors hover:bg-white/90"
      >
        See plans <ArrowRight className="size-3.5" />
      </Link>
    </Poster>
  );
}

function StepLink({
  href,
  dir,
  title,
}: {
  href: string;
  dir: "prev" | "next";
  title: string;
}) {
  return (
    <Link
      href={href}
      title={title}
      aria-label={`${dir === "prev" ? "Previous" : "Next"} lesson: ${title}`}
      className="grid size-11 shrink-0 place-items-center rounded-xl border border-line-strong bg-white text-fg/70 transition-colors hover:bg-surface-2/60 hover:text-fg"
    >
      {dir === "prev" && (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          className="size-4"
          aria-hidden
        >
          <path d="M10 3.5 5.5 8l4.5 4.5" />
        </svg>
      )}
      {dir === "next" && (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          className="size-4"
          aria-hidden
        >
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
      )}
    </Link>
  );
}
