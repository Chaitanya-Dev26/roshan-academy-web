import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { lesson, lessonResource } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { bunnyEnabled } from "@/lib/env";
import { embedUrl } from "@/lib/bunny";
import { contentTree } from "@/lib/admin";
import { LessonForm, LessonVideo, PublishControl, ResourceForm } from "@/components/admin/LessonEditor";
import { Icon } from "@/components/kit/icons";
import { ActionButton } from "@/components/kit/Modal";
import { button } from "@/components/kit/styles";
import { Card, Page, PageSkeleton } from "@/components/kit/ui";
import { deleteLesson, deleteResource } from "../../actions";

export const metadata: Metadata = { title: "Edit lesson" };

export default function LessonPage({ params }: PageProps<"/admin/content/[moduleId]/[lessonId]">) {
  return (
    <Suspense fallback={<PageSkeleton aside />}>
      <LessonEditor params={params} />
    </Suspense>
  );
}

async function LessonEditor({ params }: { params: Promise<{ moduleId: string; lessonId: string }> }) {
  await requireAdmin();
  const { moduleId, lessonId } = await params;
  const uuid = z.uuid();
  if (!uuid.safeParse(moduleId).success || !uuid.safeParse(lessonId).success) notFound();

  const [modules, [l], resources] = await Promise.all([
    contentTree(),
    db.select().from(lesson).where(eq(lesson.id, lessonId)).limit(1),
    db.select().from(lessonResource).where(eq(lessonResource.lessonId, lessonId)).orderBy(asc(lessonResource.createdAt)),
  ]);
  const mi = modules.findIndex((m) => m.id === moduleId);
  const mod = modules[mi];
  if (!mod || !l || l.moduleId !== mod.id) notFound();

  // Previous and next across the whole course, to go through lessons one after another
  const all = modules.flatMap((m) => m.lessons.map((x) => ({ id: x.id, title: x.title, moduleId: m.id })));
  const at = all.findIndex((x) => x.id === l.id);
  const step = (x: (typeof all)[number] | undefined, dir: "left" | "right", label: string) =>
    x ? (
      <Link href={`/admin/content/${x.moduleId}/${x.id}`} aria-label={`${label} lesson: ${x.title}`} title={x.title} className={button("secondary", "icon")}>
        <Icon name={dir} />
      </Link>
    ) : (
      <span className={`${button("secondary", "icon")} pointer-events-none opacity-40`} aria-hidden>
        <Icon name={dir} />
      </span>
    );

  return (
    <Page
      title={l.title}
      back={{ href: `/admin/content/${mod.id}`, label: mod.title }}
      subtitle={`Lesson ${mi + 1}.${mod.lessons.findIndex((x) => x.id === l.id) + 1}`}
      actions={
        <>
          <PublishControl kind="lesson" id={l.id} title={l.title} published={l.published} hasVideo={l.videoStatus === "ready"} />
          <Link href={`/learn/${mod.slug}/${l.slug}`} className={button("secondary")}>
            <Icon name="view" /> View as student
          </Link>
          <span className="flex gap-1.5">
            {step(all[at - 1], "left", "Previous")}
            {step(all[at + 1], "right", "Next")}
          </span>
        </>
      }
    >
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card id="video-h" title="Video">
            <LessonVideo lessonId={l.id} moduleId={mod.id} title={l.title} enabled={bunnyEnabled} status={l.videoStatus} durationSec={l.durationSec} embedSrc={l.videoStatus === "ready" && l.bunnyVideoId && bunnyEnabled ? embedUrl(l.bunnyVideoId).src : null} />
          </Card>

          <Card id="downloads-h" title="Downloads" description="Files students can open next to the video, like PDFs and chart templates." flush>
            {resources.length > 0 && (
              <ul className="divide-y divide-line border-b border-line">
                {resources.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2.5 pl-5 pr-3">
                    <Icon name="file" className="size-4 text-fg/60" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{r.title}</span>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="block truncate rounded text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline">
                        {r.url}
                      </a>
                    </span>
                    <ActionButton action={deleteResource.bind(null, r.id)} variant="quiet" size="icon" label={`Remove ${r.title}`} confirm={{ title: `Remove “${r.title}”?`, body: "Students can't open it from this lesson any more. The file itself stays where it is.", label: "Remove", cancel: "Keep it" }}>
                      <Icon name="trash" />
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )}
            <div className="p-5">
              <ResourceForm lessonId={l.id} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card id="details-h" title="Details">
            {/* The key resets the fields after saving or moving to another lesson */}
            <LessonForm key={l.id} lesson={{ id: l.id, title: l.title, slug: l.slug, description: l.description, isFreePreview: l.isFreePreview, moduleId: mod.id, moduleSlug: mod.slug }} modules={modules.map((m) => ({ id: m.id, title: m.title }))} />
          </Card>
          <Card id="delete-h" title="Delete this lesson" description="To only hide it from students, switch it to Draft instead.">
            <ActionButton action={deleteLesson.bind(null, l.id)} confirm={{ title: `Delete “${l.title}”?`, body: "Its video, downloads and every student's progress and notes on it are deleted too. It can't be undone.", label: "Delete lesson", cancel: "Keep it" }}>
              <Icon name="trash" /> Delete lesson
            </ActionButton>
          </Card>
        </div>
      </div>
    </Page>
  );
}
