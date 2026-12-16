import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courseModule, lesson } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { bunnyEnabled } from "@/lib/env";
import { ActionButton, LessonForm } from "@/components/admin/ContentForms";
import { AdminPage, Card, PageSkeleton } from "@/components/admin/AdminUI";
import VideoUploader from "@/components/admin/VideoUploader";
import { deleteLesson, updateLesson } from "../../actions";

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

  return (
    <AdminPage title={l.title} eyebrow="Lesson" back={{ href: `/admin/content/${moduleId}`, label: row.moduleTitle }}>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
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

        <div className="space-y-8">
          <Card title="Lesson details">
            <LessonForm
              action={updateLesson.bind(null, l.id)}
              submitLabel="Save lesson"
              defaults={{ title: l.title, slug: l.slug, description: l.description, published: l.published }}
              isFreePreview={l.isFreePreview}
            />
          </Card>
          <Card title="Danger zone">
            <ActionButton action={deleteLesson.bind(null, l.id)} variant="danger" confirm={`Delete "${l.title}"? Its video is deleted from Bunny too.`}>
              Delete lesson
            </ActionButton>
          </Card>
        </div>
      </div>
    </AdminPage>
  );
}
