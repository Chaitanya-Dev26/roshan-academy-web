import { Suspense } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/session";
import { bunnyEnabled } from "@/lib/env";
import { moduleForEditing } from "@/lib/admin";
import Workspace, { WorkspaceSkeleton } from "@/components/admin/editor/Workspace";

/**
 * The module editor, shared by the module's page and its sub modules' pages, so opening another sub module is
 * instant. Everything is loaded and checked here; the pages below hold nothing of their own.
 */
export default function ModuleLayout({ children, params }: LayoutProps<"/admin/content/[moduleId]">) {
  return (
    <>
      {children}
      <Suspense fallback={<WorkspaceSkeleton />}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}

async function Editor({ params }: { params: Promise<{ moduleId: string }> }) {
  await requireAdmin();
  const { moduleId } = await params;
  const m = z.uuid().safeParse(moduleId).success ? await moduleForEditing(moduleId) : null;
  if (!m) notFound();
  return <Workspace key={m.id} module={m} uploadsEnabled={bunnyEnabled} />;
}
