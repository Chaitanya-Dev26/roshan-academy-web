import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courseModule, lesson } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { formatDuration } from "@/lib/course-meta";
import { ActionButton, LessonForm, ModuleForm } from "@/components/admin/ContentForms";
import { AdminPage, Card, EmptyRow, List, MoveIcon, OutlineRow, PageSkeleton, PublishedBadge, SectionTitle } from "@/components/admin/AdminUI";
import { StatusBadge } from "@/components/admin/VideoUploader";
import { createLesson, deleteModule, moveLesson, setLessonPublished, updateModule } from "../actions";

export const metadata: Metadata = { title: "Edit module" };

export default function ModulePage({ params }: PageProps<"/admin/content/[moduleId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ModuleEditor params={params} />
    </Suspense>
  );
}

async function ModuleEditor({ params }: { params: Promise<{ moduleId: string }> }) {
  await requireAdmin();
  const { moduleId } = await params;
  if (!z.uuid().safeParse(moduleId).success) notFound();

  const [mod] = await db.select().from(courseModule).where(eq(courseModule.id, moduleId)).limit(1);
  if (!mod) notFound();
  const [lessons, order] = await Promise.all([
    db.select().from(lesson).where(eq(lesson.moduleId, moduleId)).orderBy(asc(lesson.position)),
    // Where this module sits in the course, for "Module 2" and "2.1" numbering
    db.select({ id: courseModule.id }).from(courseModule).orderBy(asc(courseModule.position)),
  ]);
  const mn = order.findIndex((m) => m.id === mod.id) + 1;

  return (
    <AdminPage title={mod.title} eyebrow={`Module ${mn}`} back={{ href: "/admin/content", label: "All modules" }}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section aria-labelledby="lessons-h">
            <SectionTitle id="lessons-h" count={lessons.length}>
              Lessons
            </SectionTitle>
            <List as="ol">
              {lessons.map((l, i) => (
                <OutlineRow
                  key={l.id}
                  number={`${mn}.${i + 1}`}
                  title={
                    <Link href={`/admin/content/${mod.id}/${l.id}`} className="underline-offset-4 hover:underline">
                      {l.title}
                    </Link>
                  }
                  meta={[l.durationSec ? formatDuration(l.durationSec) : null, l.isFreePreview ? "Free preview" : null].filter(Boolean).join(" · ") || undefined}
                  badgesClass="sm:w-44"
                  badges={
                    <>
                      <StatusBadge status={l.videoStatus} />
                      <PublishedBadge published={l.published} />
                    </>
                  }
                  actions={
                    <>
                      <ActionButton action={moveLesson.bind(null, l.id, "up")} label={`Move ${l.title} up`}>
                        <MoveIcon dir="up" />
                      </ActionButton>
                      <ActionButton action={moveLesson.bind(null, l.id, "down")} label={`Move ${l.title} down`}>
                        <MoveIcon dir="down" />
                      </ActionButton>
                      <ActionButton action={setLessonPublished.bind(null, l.id, !l.published)}>{l.published ? "Unpublish" : "Publish"}</ActionButton>
                    </>
                  }
                />
              ))}
              {lessons.length === 0 && <EmptyRow>No lessons yet. Add the first one.</EmptyRow>}
            </List>
          </section>

          <Card title="Module details">
            <ModuleForm
              action={updateModule.bind(null, mod.id)}
              submitLabel="Save module"
              defaults={{ title: mod.title, slug: mod.slug, description: mod.description, published: mod.published }}
              minTier={mod.minTier}
            />
          </Card>

          <Card title="Danger zone" description="Deleting a module also deletes all its lessons and their videos. This can't be undone.">
            <ActionButton
              action={deleteModule.bind(null, mod.id)}
              variant="danger"
              confirm={`Delete "${mod.title}" and all ${lessons.length} of its lessons? Videos are deleted from Bunny too.`}
            >
              Delete module
            </ActionButton>
          </Card>
        </div>

        <Card title="New lesson">
          <LessonForm action={createLesson.bind(null, mod.id)} submitLabel="Create lesson" />
        </Card>
      </div>
    </AdminPage>
  );
}
