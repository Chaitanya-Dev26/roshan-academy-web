import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getCourse, type CourseLesson } from "@/lib/course";
import { bunnyEnabled } from "@/lib/env";
import { embedUrl } from "@/lib/bunny";
import { tierLabels, WATERMARK_VIDEOS, type Tier } from "@/lib/course-meta";
import { LessonPlayer } from "@/components/learn/LessonPlayer";
import { CheckIcon, LearnSkeleton, LessonRow, LockIcon, lessonNumber } from "@/components/learn/LearnUI";
import { pageClass } from "@/components/admin/AdminUI";
import { buttonClass } from "@/components/ui/styles";
import { ActionButton } from "@/components/admin/ContentForms";
import { NoteForm, NoteTime } from "@/components/learn/Notes";
import { addNote, completeAndNext, deleteNote, setLessonComplete } from "../../actions";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { lessonNote, lessonResource } from "@/db/schema";
import { dateFmt } from "@/lib/course-meta";

export const metadata: Metadata = { title: "Lesson" };

export default function LessonPage({ params }: PageProps<"/learn/[moduleSlug]/[lessonSlug]">) {
  return (
    <Suspense fallback={<LearnSkeleton />}>
      <Lesson params={params} />
    </Suspense>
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
  const { modules, lessons } = await getCourse(user.id, user.role === "admin");

  const mod = modules.find((m) => m.slug === moduleSlug);
  const l = mod?.lessons.find((x) => x.slug === lessonSlug);
  if (!mod || !l) notFound();

  const at = lessons.findIndex((x) => x.id === l.id);
  const prev = lessons[at - 1];
  const next = lessons[at + 1];
  const playable = l.access === "watch" && l.videoStatus === "ready" && l.bunnyVideoId && bunnyEnabled;
  // Timestamped notes first, in video order; then notes written without a video
  // Download links only for students who can watch: they'd unlock paid material otherwise
  const resources =
    l.access === "watch"
      ? await db
          .select({ id: lessonResource.id, title: lessonResource.title, url: lessonResource.url })
          .from(lessonResource)
          .where(eq(lessonResource.lessonId, l.id))
          .orderBy(asc(lessonResource.createdAt))
      : [];
  const notes =
    l.access === "watch"
      ? await db
          .select({ id: lessonNote.id, body: lessonNote.body, positionSec: lessonNote.positionSec, createdAt: lessonNote.createdAt })
          .from(lessonNote)
          .where(and(eq(lessonNote.userId, user.id), eq(lessonNote.lessonId, l.id)))
          .orderBy(sql`${lessonNote.positionSec} asc nulls last`, asc(lessonNote.createdAt))
      : [];

  const mi = modules.indexOf(mod);
  const number = lessonNumber(mi, mod.lessons.indexOf(l));

  return (
    <div className={pageClass}>
      <Link href={`/learn#${mod.slug}`} className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-fg">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5" aria-hidden>
          <path d="M10 3.5 5.5 8l4.5 4.5" />
        </svg>
        Module {mi + 1} · {mod.title}
      </Link>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {playable ? (
            <LessonPlayer key={l.id} src={embedUrl(l.bunnyVideoId!, { startSec: resumeAt(l) }).src} lessonId={l.id} title={l.title} completed={l.completed} watermark={WATERMARK_VIDEOS && user.role !== "admin" ? user.email : undefined} />
          ) : l.access === "locked" ? (
            <Locked minTier={mod.minTier} thumbnail={l.thumbnailUrl} />
          ) : (
            <Placeholder>
              <p className="text-base font-medium">Video coming soon</p>
              <p className="mt-1 text-sm text-fg/60">This lesson&apos;s video is still being prepared.</p>
            </Placeholder>
          )}

          <div className="mt-6">
            <p className="font-mono text-xs tabular-nums text-muted">
              Lesson {number} <span className="font-sans">· {mod.lessons.indexOf(l) + 1} of {mod.lessons.length} in this module</span>
            </p>
            <h1 className="mt-1.5 text-xl font-semibold tracking-[-0.015em] md:text-2xl">{l.title}</h1>
            {l.description && <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-fg/65">{l.description}</p>}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
            {l.access === "watch" &&
              (l.completed ? (
                <>
                  <span className="mr-1 inline-flex items-center gap-1.5 text-sm text-up">
                    <CheckIcon /> Completed
                  </span>
                  <ActionButton action={setLessonComplete.bind(null, l.id, false)}>Mark as not done</ActionButton>
                </>
              ) : next ? (
                <>
                  <ActionButton action={completeAndNext.bind(null, l.id)} variant="primary">
                    Complete &amp; next
                  </ActionButton>
                  <ActionButton action={setLessonComplete.bind(null, l.id, true)}>Mark complete</ActionButton>
                </>
              ) : (
                <ActionButton action={setLessonComplete.bind(null, l.id, true)} variant="primary">
                  Mark complete
                </ActionButton>
              ))}
            <div className="ml-auto flex gap-2">
              {prev && <NavLink href={prev.href} label="Previous" title={prev.title} />}
              {next && <NavLink href={next.href} label="Next" title={next.title} />}
            </div>
          </div>

          {resources.length > 0 && (
            <section aria-labelledby="downloads-h" className="mt-8">
              <h2 id="downloads-h" className="mb-3 text-sm font-medium">
                Downloads
              </h2>
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                {resources.map((r) => (
                  <li key={r.id}>
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-2/60">
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 text-muted" aria-hidden>
                        <path d="M9 2.5H4.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V6L9 2.5Z" />
                        <path d="M9 2.5V6h3.5M8 8.5v3M6.5 10 8 11.5 9.5 10" />
                      </svg>
                      <span className="min-w-0 flex-1 truncate">{r.title}</span>
                      <span className="shrink-0 text-xs text-muted">Opens in a new tab</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {l.access === "watch" && (
            <section aria-labelledby="notes-h" className="mt-8">
              <h2 id="notes-h" className="mb-3 text-sm font-medium">
                Your notes {notes.length > 0 && <span className="ml-1 font-normal text-muted">{notes.length}</span>}
              </h2>
              <div className="overflow-hidden rounded-lg border border-line bg-surface">
                <div className="p-4">
                  <NoteForm action={addNote.bind(null, l.id)} />
                </div>
                {notes.length > 0 && (
                  <ul className="divide-y divide-line border-t border-line">
                    {notes.map((n) => (
                      <li key={n.id} className="group flex items-start gap-3 px-4 py-3">
                        {n.positionSec !== null ? <NoteTime sec={n.positionSec} /> : <span className="w-[42px] shrink-0" aria-hidden />}
                        <p className="min-w-0 flex-1 whitespace-pre-line break-words text-sm leading-relaxed text-fg/85">{n.body}</p>
                        <span className="hidden shrink-0 text-xs text-muted sm:block">{dateFmt.format(n.createdAt)}</span>
                        <ActionButton action={deleteNote.bind(null, n.id)} label="Delete note" confirm="Delete this note?">
                          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="size-3.5" aria-hidden>
                            <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5" />
                          </svg>
                        </ActionButton>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="mt-2 text-xs text-muted">Only you can see your notes. Click a time to play the video from there.</p>
            </section>
          )}
        </div>

        <aside aria-label={`Lessons in ${mod.title}`} className="h-fit overflow-hidden rounded-lg border border-line bg-surface lg:sticky lg:top-6">
          <div className="border-b border-line px-4 py-3">
            <p className="text-[13px] text-muted">Module {mi + 1}</p>
            <p className="mt-0.5 text-sm font-medium">{mod.title}</p>
          </div>
          <ol className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {mod.lessons.map((x, i) => (
              <LessonRow key={x.id} lesson={x} number={lessonNumber(mi, i)} current={x.id === l.id} compact />
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}

function Placeholder({ children, thumbnail }: { children: React.ReactNode; thumbnail?: string | null }) {
  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-line bg-surface text-center">
      {thumbnail && (
        // Blurred thumbnail behind the lock. Plain <img>: it's on Bunny's CDN and purely decorative.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnail} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-20 blur-xl" />
      )}
      <div className="relative px-6">{children}</div>
    </div>
  );
}

function Locked({ minTier, thumbnail }: { minTier: Tier; thumbnail: string | null }) {
  return (
    <Placeholder thumbnail={thumbnail}>
      <LockIcon className="mx-auto size-5 text-fg/70" />
      <p className="mt-3 text-base font-medium">This lesson is in the {tierLabels[minTier]} plan</p>
      <p className="mt-1 text-sm text-fg/60">Choose a plan to unlock it and the rest of the module.</p>
      <Link href="/billing" className={`mt-5 ${buttonClass("primary")}`}>
        See plans
      </Link>
    </Placeholder>
  );
}

function NavLink({ href, label, title }: { href: string; label: "Previous" | "Next"; title: string }) {
  return (
    <Link href={href} title={title} className={`${buttonClass("ghost", "sm")} gap-1.5`}>
      {label === "Previous" && (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5" aria-hidden>
          <path d="M10 3.5 5.5 8l4.5 4.5" />
        </svg>
      )}
      {label}
      {label === "Next" && (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5" aria-hidden>
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
      )}
    </Link>
  );
}
