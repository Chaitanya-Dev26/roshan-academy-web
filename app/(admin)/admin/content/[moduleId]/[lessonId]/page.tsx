import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courseModule, lesson, lessonResource } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { bunnyEnabled } from "@/lib/env";
import { ActionButton, LessonForm } from "@/components/admin/ContentForms";
import { AdminPage, Card, PageSkeleton } from "@/components/admin/AdminUI";
import VideoUploader from "@/components/admin/VideoUploader";
import { ResourceForm } from "@/components/admin/ResourceForm";
import { addResource, deleteLesson, deleteResource, updateLesson } from "../../actions";

export const metadata: Metadata = { title: "Edit lesson" };

export default function LessonPage({ params }: PageProps<"/admin/content/[moduleId]/[lessonId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LessonEditor params={params} />
    </Suspense>
  );
}

async function LessonEditor({ params }: { params: Promise<{ moduleId: string; lessonId: string }> }) {
  await requireAdmin();
  const { moduleId, lessonId } = await params;
  const uuid = z.uuid();
  if (!uuid.safeParse(moduleId).success || !uuid.safeParse(lessonId).success) notFound();

  const [row] = await db
    .select({ lesson, moduleTitle: courseModule.title })
    .from(lesson)
    .innerJoin(courseModule, eq(lesson.moduleId, courseModule.id))
    .where(and(eq(lesson.id, lessonId), eq(lesson.moduleId, moduleId)))
    .limit(1);
  if (!row) notFound();
  const l = row.lesson;
  const resources = await db.select().from(lessonResource).where(eq(lessonResource.lessonId, l.id)).orderBy(asc(lessonResource.createdAt));

  return (
    <AdminPage title={l.title} eyebrow={`Lesson in ${row.moduleTitle}`} back={{ href: `/admin/content/${moduleId}`, label: row.moduleTitle }}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card title="Video">
            <VideoUploader
              lessonId={l.id}
              enabled={bunnyEnabled}
              status={l.videoStatus}
              encodeProgress={l.encodeProgress}
              durationSec={l.durationSec}
              thumbnailUrl={l.thumbnailUrl}
            />
          </Card>

          <Card title="Downloads" description="Files students can open from this lesson, like PDFs and chart templates." flush>
            {resources.length > 0 && (
              <ul className="divide-y divide-line border-b border-line">
                {resources.map((r) => (
                  <li key={r.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.title}</p>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-muted underline-offset-4 hover:text-fg hover:underline">
                        {r.url}
                      </a>
                    </div>
                    <ActionButton action={deleteResource.bind(null, r.id)} variant="danger" confirm={`Remove "${r.title}"?`}>
                      Remove
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )}
            <div className="p-5">
              <ResourceForm action={addResource.bind(null, l.id)} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Lesson details">
            <LessonForm
              action={updateLesson.bind(null, l.id)}
              submitLabel="Save lesson"
              defaults={{ title: l.title, slug: l.slug, description: l.description, published: l.published }}
              isFreePreview={l.isFreePreview}
            />
          </Card>
          <Card title="Danger zone" description="The lesson and its video are deleted for good.">
            <ActionButton action={deleteLesson.bind(null, l.id)} variant="danger" confirm={`Delete "${l.title}"? Its video is deleted from Bunny too.`}>
              Delete lesson
            </ActionButton>
          </Card>
        </div>
      </div>
    </AdminPage>
  );
}
