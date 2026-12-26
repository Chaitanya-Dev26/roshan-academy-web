import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { bunnyEnabled } from "@/lib/env";
import { contentTree } from "@/lib/admin";
import ContentBoard from "@/components/admin/ContentBoard";
import { boardModule } from "@/components/admin/board-data";
import { NewModuleButton } from "@/components/admin/ModuleDialogs";
import UploadButton from "@/components/admin/UploadButton";
import { Card, Empty, Page, PageSkeleton } from "@/components/kit/ui";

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
  const modules = await contentTree();

  if (modules.length === 0) {
    return (
      <Page title="Content" subtitle="Your course: modules, and the lessons inside them.">
        <Card>
          <Empty icon="content" title="Start with a module" action={<NewModuleButton variant="primary" />}>
            A module is a chapter of your course, like “Price Action”. After that, drop your videos in and each one becomes a lesson.
          </Empty>
        </Card>
      </Page>
    );
  }
  return (
    <Page
      title="Content"
      subtitle="Your whole course, in the order students see it. Drag the dots to rearrange, and switch things to Live when they're ready."
      actions={
        <>
          <NewModuleButton />
          <UploadButton modules={modules.map(({ id, title }) => ({ id, title }))} enabled={bunnyEnabled} />
        </>
      }
    >
      <ContentBoard modules={modules.map(boardModule)} uploadsEnabled={bunnyEnabled} />
    </Page>
  );
}
