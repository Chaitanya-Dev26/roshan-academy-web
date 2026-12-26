import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { moduleCover } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { bunnyEnabled } from "@/lib/env";
import { contentTree } from "@/lib/admin";
import { coverUrl } from "@/lib/course";
import { moduleDetails } from "@/lib/module-details";
import ContentBoard from "@/components/admin/ContentBoard";
import { boardModule } from "@/components/admin/board-data";
import { PublishControl } from "@/components/admin/LessonEditor";
import { CoverPicker, ModuleForm } from "@/components/admin/ModuleSettings";
import { ModuleArt } from "@/components/learn/Art";
import { Icon } from "@/components/kit/icons";
import { ActionButton } from "@/components/kit/Modal";
import { button } from "@/components/kit/styles";
import { Card, Page, PageSkeleton } from "@/components/kit/ui";
import { deleteModule } from "../actions";

export const metadata: Metadata = { title: "Edit module" };

export default function ModulePage({ params }: PageProps<"/admin/content/[moduleId]">) {
  return (
    <Suspense fallback={<PageSkeleton aside />}>
      <ModuleEditor params={params} />
    </Suspense>
  );
}

async function ModuleEditor({ params }: { params: Promise<{ moduleId: string }> }) {
  await requireAdmin();
  const { moduleId } = await params;
  if (!z.uuid().safeParse(moduleId).success) notFound();

  const [modules, [cover]] = await Promise.all([
    contentTree(),
    db.select({ updatedAt: moduleCover.updatedAt }).from(moduleCover).where(eq(moduleCover.moduleId, moduleId)).limit(1),
  ]);
  const at = modules.findIndex((m) => m.id === moduleId);
  const mod = modules[at];
  if (!mod) notFound();
  const n = mod.lessons.length;

  return (
    <Page
      title={mod.title}
      back={{ href: "/admin/content", label: "Content" }}
      subtitle={`Module ${at + 1} of ${modules.length}`}
      actions={
        <>
          <PublishControl kind="module" id={mod.id} title={mod.title} published={mod.published} />
          <Link href={`/learn/${mod.slug}`} className={button("secondary")}>
            <Icon name="view" /> View as student
          </Link>
        </>
      }
    >
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <section aria-labelledby="lessons-h">
            <h2 id="lessons-h" className="mb-3 text-[15px] font-semibold">
              Lessons
            </h2>
            <ContentBoard modules={[boardModule(mod)]} uploadsEnabled={bunnyEnabled} single />
          </section>
          <Card id="delete-h" title="Delete this module" description={`${n === 0 ? "It has no lessons." : `Its ${n === 1 ? "lesson and video are" : `${n} lessons and their videos are`} deleted too.`} To only hide it from students, switch it to Draft instead.`}>
            <ActionButton
              action={deleteModule.bind(null, mod.id)}
              confirm={{ title: `Delete “${mod.title}”?`, body: n === 0 ? "It has no lessons. This can't be undone." : `This also deletes ${n === 1 ? "its lesson" : `all ${n} of its lessons`}, their videos and every student's progress in them. It can't be undone.`, label: "Delete module", cancel: "Keep it" }}
            >
              <Icon name="trash" /> Delete module
            </ActionButton>
          </Card>
        </div>

        <div className="space-y-6">
          <Card id="cover-h" title="Picture">
            <CoverPicker moduleId={mod.id} coverUrl={cover ? coverUrl(mod.id, cover.updatedAt) : null}>
              <ModuleArt number={at + 1} seed={mod.slug} />
            </CoverPicker>
          </Card>
          <Card id="details-h" title="Details">
            {/* Starts with the text students see today, so it can be edited instead of written from nothing */}
            <ModuleForm module={{ id: mod.id, title: mod.title, slug: mod.slug, description: mod.description, outcomes: mod.outcomes || (moduleDetails[mod.slug]?.learn ?? []).join("\n"), minTier: mod.minTier }} />
          </Card>
        </div>
      </div>
    </Page>
  );
}
