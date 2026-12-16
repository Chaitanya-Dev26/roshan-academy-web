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
import { CheckIcon, LearnSkeleton, LessonRow, LockIcon } from "@/components/learn/LearnUI";
import { ActionButton } from "@/components/admin/ContentForms";
import { setLessonComplete } from "../../actions";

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

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8 md:px-10 md:py-12">
      <Link href={`/learn#${mod.slug}`} className="text-sm text-muted transition-colors hover:text-fg">
        ← {mod.title}
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          {playable ? (
            <LessonPlayer key={l.id} src={embedUrl(l.bunnyVideoId!, { startSec: resumeAt(l) }).src} lessonId={l.id} title={l.title} completed={l.completed} watermark={WATERMARK_VIDEOS && user.role !== "admin" ? user.email : undefined} />
          ) : l.access === "locked" ? (
            <Locked minTier={mod.minTier} thumbnail={l.thumbnailUrl} />
          ) : (
            <Placeholder>
              <p className="text-lg font-medium">Video coming soon</p>
              <p className="mt-1.5 text-sm text-fg/60">This lesson&apos;s video is still being prepared.</p>
            </Placeholder>
          )}

          <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            {mod.title} · Lesson {mod.lessons.indexOf(l) + 1} of {mod.lessons.length}
          </p>
          <h1 className="mt-2 text-[clamp(1.75rem,3.5vw,2.5rem)] font-semibold leading-tight tracking-[-0.03em]">{l.title}</h1>
          {l.description && <p className="mt-3 max-w-2xl whitespace-pre-line leading-relaxed text-fg/65">{l.description}</p>}

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
            {l.access === "watch" &&
              (l.completed ? (
                <>
                  <span className="inline-flex items-center gap-2 text-sm text-up">
                    <CheckIcon /> Completed
                  </span>
                  <ActionButton action={setLessonComplete.bind(null, l.id, false)}>Mark as not done</ActionButton>
                </>
              ) : (
                <ActionButton action={setLessonComplete.bind(null, l.id, true)} variant="primary">
                  Mark complete
                </ActionButton>
              ))}
            <div className="ml-auto flex gap-2">
              {prev && <NavLink href={prev.href} label="Previous" title={prev.title} />}
              {next && <NavLink href={next.href} label="Next" title={next.title} primary />}
            </div>
          </div>
        </div>

        <aside aria-label={`Lessons in ${mod.title}`} className="h-fit overflow-hidden rounded-2xl border border-line bg-white/[0.015] lg:sticky lg:top-24">
          <div className="border-b border-line px-5 py-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Module</p>
            <p className="mt-1 font-medium">{mod.title}</p>
          </div>
          <ol className="max-h-[60vh] overflow-y-auto">
            {mod.lessons.map((x, i) => (
              <LessonRow key={x.id} lesson={x} index={i} current={x.id === l.id} />
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}

function Placeholder({ children, thumbnail }: { children: React.ReactNode; thumbnail?: string | null }) {
  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-line bg-tile text-center">
      {thumbnail && (
        // Blurred thumbnail behind the lock. Plain <img>: it's on Bunny's CDN and purely decorative.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnail} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-25 blur-xl" />
      )}
      <div className="relative px-6">{children}</div>
    </div>
  );
}

function Locked({ minTier, thumbnail }: { minTier: Tier; thumbnail: string | null }) {
  return (
    <Placeholder thumbnail={thumbnail}>
      <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-line bg-bg/60">
        <LockIcon className="size-4" />
      </span>
      <p className="mt-4 text-lg font-medium">This lesson is in the {tierLabels[minTier]} plan</p>
      <p className="mt-1.5 text-sm text-fg/60">Choose a plan to unlock it and the rest of the module.</p>
      <Link href="/billing" className="mt-5 inline-flex rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-soft">
        See plans
      </Link>
    </Placeholder>
  );
}

function NavLink({ href, label, title, primary = false }: { href: string; label: string; title: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      title={title}
      className={`inline-flex items-center rounded-full px-4 py-2 text-sm font-medium transition-colors ${
        primary ? "bg-white/[0.08] text-fg hover:bg-white/[0.12]" : "border border-line text-fg/75 hover:bg-white/[0.05] hover:text-fg"
      }`}
    >
      {label === "Previous" ? "← " : ""}
      {label}
      {label === "Next" ? " →" : ""}
    </Link>
  );
}
