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
import { dateFmt, tierLabels, watchTime, WATERMARK_VIDEOS, type Tier } from "@/lib/course-meta";
import { mentor } from "@/lib/content";
import { DEMO, demoCourse, demoLessonNotes, demoResources } from "@/lib/dashboard-demo";
import { addNote, completeAndNext, deleteNote, setLessonComplete } from "@/app/(app)/learn/actions";
import { demoNoop, demoNote } from "@/app/(app)/learn/demo-actions";
import UserMenu from "@/components/app/UserMenu";
import { Icon, PlayIcon } from "@/components/kit/icons";
import { ActionButton } from "@/components/kit/Modal";
import { button, card } from "@/components/kit/styles";
import { Status } from "@/components/kit/ui";
import Logo from "@/components/landing-v2/Logo";
import AdminStrip, { asStudentsSee } from "@/components/learn/AdminStrip";
import { Picture } from "@/components/learn/Art";
import { CourseContents, lessonNumber, Ring } from "@/components/learn/course-ui";
import { NoteForm, NoteTime } from "@/components/learn/LessonControls";
import { LessonPlayer } from "@/components/learn/LessonPlayer";
import LessonTabs from "@/components/learn/LessonTabs";
import PlayerFrame from "@/components/learn/PlayerFrame";

export const metadata: Metadata = { title: "Lesson" };

export default function LessonPage({ params }: PageProps<"/learn/[moduleSlug]/[lessonSlug]">) {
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
          <div className="bg-fg">
            <div className="mx-auto aspect-video lg:max-w-[calc((100svh-11rem)*16/9)]" />
          </div>
          <div className="m-6 h-8 w-80 max-w-full rounded-lg bg-[#ececec]" />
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

async function Lesson({ params }: { params: Promise<{ moduleSlug: string; lessonSlug: string }> }) {
  const { moduleSlug, lessonSlug } = await params;
  const user = await requireUser(`/learn/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(lessonSlug)}`);
  const now = new Date();
  // MOCK DATA while previewing the design (see lib/dashboard-demo.ts)
  const isAdmin = user.role === "admin";
  const { modules, lessons } = DEMO ? demoCourse(now) : await getCourse(user.id, isAdmin, moduleSlug, lessonSlug);

  const mod = modules.find((m) => m.slug === moduleSlug);
  const l = mod?.lessons.find((x) => x.slug === lessonSlug);
  if (!mod || !l) notFound();

  const at = lessons.findIndex((x) => x.id === l.id);
  const prev = lessons[at - 1];
  const next = lessons[at + 1];
  const canWatch = l.access === "watch";

  // Downloads and notes only for students who can watch: they'd unlock paid material otherwise
  const [resources, notes] = DEMO
    ? [demoResources(), demoLessonNotes(now)]
    : canWatch
      ? await Promise.all([
          db.select({ id: lessonResource.id, title: lessonResource.title, url: lessonResource.url }).from(lessonResource).where(eq(lessonResource.lessonId, l.id)).orderBy(asc(lessonResource.createdAt)),
          // Timestamped notes first, in video order; then notes written without a video
          db
            .select({ id: lessonNote.id, body: lessonNote.body, positionSec: lessonNote.positionSec, createdAt: lessonNote.createdAt })
            .from(lessonNote)
            .where(and(eq(lessonNote.userId, user.id), eq(lessonNote.lessonId, l.id)))
            .orderBy(sql`${lessonNote.positionSec} asc nulls last`, asc(lessonNote.createdAt)),
        ])
      : [[], []];

  const actions = DEMO
    ? { complete: demoNoop, undo: demoNoop, completeNext: demoNoop, note: demoNote.bind(null, l.id), remove: () => demoNoop }
    : {
        complete: setLessonComplete.bind(null, l.id, true),
        undo: setLessonComplete.bind(null, l.id, false),
        completeNext: completeAndNext.bind(null, l.id),
        note: addNote.bind(null, l.id),
        remove: (id: string) => deleteNote.bind(null, id),
      };

  const mi = modules.indexOf(mod);
  const number = lessonNumber(mi, mod.lessons.indexOf(l));
  const done = lessons.filter((x) => x.completed).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const contents = <CourseContents modules={modules} currentId={l.id} />;

  const video =
    canWatch && l.videoStatus === "ready" && l.bunnyVideoId && bunnyEnabled ? (
      <LessonPlayer
        key={l.id}
        src={embedUrl(l.bunnyVideoId, { startSec: resumeAt(l) }).src}
        lessonId={l.id}
        title={l.title}
        completed={l.completed}
        watermark={WATERMARK_VIDEOS && !isAdmin ? user.email : undefined}
      />
    ) : !canWatch ? (
      <Locked minTier={mod.minTier} lesson={l} />
    ) : (
      <Poster lesson={l} number={number}>
        <span className="grid size-16 place-items-center rounded-full bg-white text-fg">
          {DEMO ? <PlayIcon className="ml-1 size-6" /> : <Icon name="clock" className="size-6" />}
        </span>
        <p className="mt-4 text-[16px] font-semibold">{DEMO ? "Sample lesson: the video plays here" : "Video coming soon"}</p>
        {!DEMO && <p className="mt-1 text-[14px] text-white/75">This lesson&apos;s video is still being prepared.</p>}
      </Poster>
    );

  return (
    <>
      <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-line bg-white px-4 sm:gap-5 sm:px-6">
        <span className="hidden sm:block">
          <Logo href="/dashboard" />
        </span>
        <span className="hidden h-6 w-px bg-line-strong sm:block" aria-hidden />
        <Link href={`/learn/${mod.slug}`} className="group flex min-w-0 items-center gap-2 rounded text-[15px] font-medium">
          <Icon name="left" stroke={1.6} />
          <span className="truncate underline-offset-4 group-hover:underline">
            <span className="sr-only">Back to </span>
            {mod.title}
          </span>
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-5">
          <Link href="/progress" className="group flex items-center gap-2.5 rounded-full text-[14px] font-medium">
            <Ring value={pct / 100} className="size-10 text-[12px]">
              {pct === 100 ? <Icon name="check" className="size-3.5" stroke={2} /> : `${pct}%`}
            </Ring>
            <span className="underline-offset-4 group-hover:underline max-md:sr-only">Your progress</span>
          </Link>
          <UserMenu area="student" compact />
        </div>
      </header>

      {isAdmin && !DEMO && <AdminStrip edit={{ href: `/admin/content/${mod.id}/${l.id}`, label: "Edit sub module" }}>{asStudentsSee(mod, l)}</AdminStrip>}

      <PlayerFrame video={video} contents={contents}>
        <div className="px-4 pb-16 pt-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between xl:gap-8">
            <div className="min-w-0">
              <h1 className="v2-display text-[22px] font-semibold leading-[1.2] sm:text-[26px]">{l.title}</h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-muted">
                <span>
                  Lesson {number}
                  {l.durationSec ? ` · ${watchTime(l.durationSec)}` : ""}
                </span>
                {l.completed && <Status state="on">Finished</Status>}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <span className="flex gap-1.5">
                {prev && <StepLink href={prev.href} dir="left" title={prev.title} />}
                {next && <StepLink href={next.href} dir="right" title={next.title} />}
              </span>
              {canWatch &&
                (l.completed ? (
                  <>
                    <ActionButton action={actions.undo} size="md">
                      Mark as not finished
                    </ActionButton>
                    {next && (
                      <Link href={next.href} className={button("primary")}>
                        Next lesson <Icon name="arrow" />
                      </Link>
                    )}
                  </>
                ) : (
                  <>
                    <ActionButton action={actions.complete} size="md" variant={next ? "secondary" : "primary"}>
                      <Icon name="check" stroke={1.8} /> Mark as finished
                    </ActionButton>
                    {next && (
                      <ActionButton action={actions.completeNext} variant="primary" size="md">
                        Finish &amp; next
                      </ActionButton>
                    )}
                  </>
                ))}
            </div>
          </div>

          <div className="mt-6">
            <LessonTabs
              key={l.id}
              panels={[
                {
                  id: "overview",
                  label: "Overview",
                  content: (
                    <div className="max-w-3xl space-y-7">
                      <p className={`whitespace-pre-line text-[15px] leading-[1.75] ${l.description ? "text-fg/85" : "text-muted"}`}>{l.description || "No description for this lesson yet."}</p>
                      <div className="border-t border-line pt-6">
                        <p className="text-[13px] text-muted">Your mentor</p>
                        <p className="mt-1 text-[15px] font-semibold">{mentor.name}</p>
                        <p className="text-[14px] text-muted">{mentor.role}</p>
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
                          <div className="max-w-3xl space-y-5">
                            <NoteForm action={actions.note} />
                            {notes.length > 0 && (
                              <ul className={`${card} divide-y divide-line`}>
                                {notes.map((n) => (
                                  <li key={n.id} className="flex items-start gap-3 py-3 pl-4 pr-2">
                                    {n.positionSec !== null && <NoteTime sec={n.positionSec} />}
                                    <p className="min-w-0 flex-1 whitespace-pre-line break-words text-[14px] leading-relaxed text-fg/85">{n.body}</p>
                                    <span className="hidden shrink-0 text-[13px] leading-6 text-muted sm:block">{dateFmt.format(n.createdAt)}</span>
                                    <span className="-my-1">
                                      <ActionButton action={actions.remove(n.id)} variant="quiet" size="icon" label="Delete note" confirm={{ title: "Delete this note?", body: "It can't be brought back.", label: "Delete note", cancel: "Keep it" }}>
                                        <Icon name="trash" />
                                      </ActionButton>
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <p className="text-[13px] text-muted">Only you can see your notes. Click a time to play the video from there.</p>
                          </div>
                        ),
                      },
                      {
                        id: "downloads",
                        label: "Downloads",
                        count: resources.length,
                        content: resources.length ? (
                          <ul className={`${card} max-w-3xl divide-y divide-line overflow-hidden`}>
                            {resources.map((r) => (
                              <li key={r.id}>
                                <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2/60">
                                  <Icon name="file" className="size-5 text-fg/60" />
                                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium underline-offset-4 group-hover:underline">{r.title}</span>
                                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] text-muted">
                                    Open <Icon name="external" className="size-3.5" />
                                  </span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[15px] text-muted">No downloads for this lesson.</p>
                        ),
                      },
                    ]
                  : []),
                { id: "contents", label: "Contents", phoneOnly: true, content: <div className="-mx-4 -mt-6 sm:-mx-6">{contents}</div> },
              ]}
            />
          </div>
        </div>
      </PlayerFrame>
    </>
  );
}

/** The video area when there's no video to play: the picture (or the drawing) with a message over it */
function Poster({ lesson, number, children, dim = false }: { lesson: CourseLesson; number: string | null; children: React.ReactNode; dim?: boolean }) {
  return (
    <div className="on-dark relative aspect-video min-h-64 w-full overflow-hidden bg-fg text-white">
      <Picture src={lesson.thumbnailUrl} seed={lesson.id} number={number} dark className={dim ? "scale-110 blur-xl" : ""} />
      <div className={`absolute inset-0 ${dim ? "bg-black/70" : "bg-black/55"}`} />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">{children}</div>
    </div>
  );
}

function Locked({ minTier, lesson }: { minTier: Tier; lesson: CourseLesson }) {
  return (
    <Poster lesson={lesson} number={null} dim>
      <Icon name="lock" className="size-7" />
      <p className="v2-display mt-4 text-[20px] font-semibold sm:text-[22px]">This lesson is in the {tierLabels[minTier]} plan</p>
      <p className="mt-1 text-[14px] text-white/75">Get the plan to open it, and the rest of the module.</p>
      <Link href="/billing" className={`${button("inverse", "lg")} mt-5`}>
        See plans <Icon name="arrow" />
      </Link>
    </Poster>
  );
}

function StepLink({ href, dir, title }: { href: string; dir: "left" | "right"; title: string }) {
  return (
    <Link href={href} title={title} aria-label={`${dir === "left" ? "Previous" : "Next"} lesson: ${title}`} className={`${button("secondary", "icon")} size-10`}>
      <Icon name={dir} stroke={1.6} />
    </Link>
  );
}
