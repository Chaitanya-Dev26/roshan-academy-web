import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { tierLabels } from "@/lib/course-meta";
import { ActionButton, ModuleForm } from "@/components/admin/ContentForms";
import { AdminPage, Card, EmptyRow, List, MoveIcon, OutlineRow, PageSkeleton, PublishedBadge, SectionTitle } from "@/components/admin/AdminUI";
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
    <AdminPage title="Content" subtitle="Modules and their lessons, in the order students see them.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="modules-h">
          <SectionTitle id="modules-h" count={modules.length}>
            Modules
          </SectionTitle>
          <List as="ol">
            {modules.map((m, i) => (
              <OutlineRow
                key={m.id}
                number={String(i + 1)}
                title={
                  <Link href={`/admin/content/${m.id}`} className="underline-offset-4 hover:underline">
                    {m.title}
                  </Link>
                }
                meta={`${m.lessons} ${m.lessons === 1 ? "lesson" : "lessons"} · ${m.ready} with video · ${tierLabels[m.minTier]}+`}
                badges={<PublishedBadge published={m.published} />}
                actions={
                  <>
                    <ActionButton action={moveModule.bind(null, m.id, "up")} label={`Move ${m.title} up`}>
                      <MoveIcon dir="up" />
                    </ActionButton>
                    <ActionButton action={moveModule.bind(null, m.id, "down")} label={`Move ${m.title} down`}>
                      <MoveIcon dir="down" />
                    </ActionButton>
                    <ActionButton action={setModulePublished.bind(null, m.id, !m.published)}>{m.published ? "Unpublish" : "Publish"}</ActionButton>
                  </>
                }
              />
            ))}
            {modules.length === 0 && <EmptyRow>No modules yet. Create the first one.</EmptyRow>}
          </List>
        </section>

        <Card title="New module">
          <ModuleForm action={createModule} submitLabel="Create module" />
        </Card>
      </div>
    </AdminPage>
  );
}
