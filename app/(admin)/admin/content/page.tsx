import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { tierLabels } from "@/lib/course-meta";
import { ActionButton, ModuleForm } from "@/components/admin/ContentForms";
import { AdminPage, Card, PageSkeleton, PublishedBadge } from "@/components/admin/AdminUI";
import { createModule, moveModule, setModulePublished } from "./actions";

export const metadata: Metadata = { title: "Content" };

export default function ContentPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireAdmin();
  const modules = await db
    .select({
      id: courseModule.id,
      title: courseModule.title,
      slug: courseModule.slug,
      minTier: courseModule.minTier,
      published: courseModule.published,
      lessons: count(lesson.id),
      ready: sql<number>`count(*) filter (where ${lesson.videoStatus} = 'ready')`.mapWith(Number),
    })
    .from(courseModule)
    .leftJoin(lesson, eq(lesson.moduleId, courseModule.id))
    .groupBy(courseModule.id)
    .orderBy(asc(courseModule.position));

  return (
    <AdminPage title={{ pre: "Course", accent: "content." }} subtitle="Modules and their lessons, in the order students see them.">
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <section aria-labelledby="modules-h">
          <h2 id="modules-h" className="text-lg font-medium">
            Modules <span className="text-muted">({modules.length})</span>
          </h2>
          <ol className="mt-4 overflow-hidden rounded-2xl border border-line">
            {modules.map((m, i) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4 last:border-0">
                <span className="w-6 font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1 basis-[calc(100%-2.5rem)] sm:basis-0">
                  <Link href={`/admin/content/${m.id}`} className="font-medium underline-offset-4 hover:text-accent-soft hover:underline">
                    {m.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted">
                    {m.lessons} {m.lessons === 1 ? "lesson" : "lessons"} · {m.ready} with video · {tierLabels[m.minTier]}+
                  </p>
                </div>
                <PublishedBadge published={m.published} />
                <div className="flex gap-1.5">
                  <ActionButton action={moveModule.bind(null, m.id, "up")} label={`Move ${m.title} up`}>
                    ↑
                  </ActionButton>
                  <ActionButton action={moveModule.bind(null, m.id, "down")} label={`Move ${m.title} down`}>
                    ↓
                  </ActionButton>
                  <ActionButton action={setModulePublished.bind(null, m.id, !m.published)}>{m.published ? "Unpublish" : "Publish"}</ActionButton>
                </div>
              </li>
            ))}
            {modules.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">No modules yet. Create the first one.</li>}
          </ol>
        </section>

        <Card title="New module">
          <ModuleForm action={createModule} submitLabel="Create module" />
        </Card>
      </div>
    </AdminPage>
  );
}
