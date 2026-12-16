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
import { AdminPage, Card, PageSkeleton, PublishedBadge } from "@/components/admin/AdminUI";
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
  const lessons = await db.select().from(lesson).where(eq(lesson.moduleId, moduleId)).orderBy(asc(lesson.position));

  return (
    <AdminPage title={mod.title} eyebrow="Module" back={{ href: "/admin/content", label: "All modules" }}>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section aria-labelledby="lessons-h">
            <h2 id="lessons-h" className="text-lg font-medium">
              Lessons <span className="text-muted">({lessons.length})</span>
            </h2>
            <ol className="mt-4 overflow-hidden rounded-2xl border border-line">
              {lessons.map((l, i) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4 last:border-0">
                  <span className="w-6 font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] sm:basis-0">
                    <Link href={`/admin/content/${mod.id}/${l.id}`} className="font-medium underline-offset-4 hover:text-accent-soft hover:underline">
                      {l.title}
                    </Link>
                    {(l.durationSec || l.isFreePreview) && (
                      <p className="mt-0.5 text-xs text-muted">
                        {[l.durationSec ? formatDuration(l.durationSec) : null, l.isFreePreview ? "Free preview" : null].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={l.videoStatus} />
                  <PublishedBadge published={l.published} />
                  <div className="flex gap-1.5">
                    <ActionButton action={moveLesson.bind(null, l.id, "up")} label={`Move ${l.title} up`}>
                      ↑
                    </ActionButton>
                    <ActionButton action={moveLesson.bind(null, l.id, "down")} label={`Move ${l.title} down`}>
                      ↓
                    </ActionButton>
                    <ActionButton action={setLessonPublished.bind(null, l.id, !l.published)}>{l.published ? "Unpublish" : "Publish"}</ActionButton>
                  </div>
                </li>
              ))}
              {lessons.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">No lessons yet. Add the first one.</li>}
            </ol>
          </section>

          <Card title="Module details">
            <ModuleForm
              action={updateModule.bind(null, mod.id)}
              submitLabel="Save module"
              defaults={{ title: mod.title, slug: mod.slug, description: mod.description, published: mod.published }}
              minTier={mod.minTier}
            />
          </Card>

          <Card title="Danger zone">
            <p className="mb-4 text-sm text-fg/60">Deleting a module also deletes all its lessons and their videos. This can&apos;t be undone.</p>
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
