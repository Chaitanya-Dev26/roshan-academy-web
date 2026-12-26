import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { moduleCards } from "@/lib/admin";
import ModuleGallery from "@/components/admin/ModuleGallery";
import { NewModuleButton } from "@/components/admin/NewModule";
import { Card, Empty, Page, PageSkeleton } from "@/components/kit/ui";

export const metadata: Metadata = { title: "Modules" };

export default function ModulesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Modules />
    </Suspense>
  );
}

async function Modules() {
  await requireAdmin();
  const modules = await moduleCards();

  if (modules.length === 0) {
    return (
      <Page title="Modules" subtitle="Your course, module by module.">
        <Card>
          <Empty icon="content" title="Create your first module" action={<NewModuleButton />}>
            A module is a chapter of your course, like “Price Action”. It has its own page with a picture and a description, and your videos inside it.
          </Empty>
        </Card>
      </Page>
    );
  }
  return (
    <Page title="Modules" subtitle="Open a module to edit it. Drag the dots to change the order." actions={<NewModuleButton />}>
      <ModuleGallery modules={modules} />
    </Page>
  );
}
