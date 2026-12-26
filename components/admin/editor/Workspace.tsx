"use client";

import { useLayoutEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import type { EditorModule } from "@/lib/admin";
import { saveNow } from "@/lib/autosave";
import { showUploadsOnPage } from "@/lib/uploads";
import { useNoStrayDrops } from "@/components/admin/files";
import { Icon } from "@/components/kit/icons";
import { button, card } from "@/components/kit/styles";
import { Empty, Notice } from "@/components/kit/ui";
import { bandClass, pageColumns } from "@/components/learn/Band";
import Bar from "./Bar";
import { editorPath, EditorContext } from "./context";
import { LessonBanner, LessonSections } from "./LessonPage";
import { ModuleBanner, ModuleSections } from "./ModulePage";
import SubModules from "./SubModules";

const grid = `${pageColumns.phone} ${pageColumns.fromXl} pb-16 xl:grid-rows-[auto_1fr]`;

/**
 * The module editor. It looks like the page students open, and everything on it is edited in place and saves itself.
 * The address decides what's open: the module, or one of its sub modules. The list of sub modules stays beside it.
 */
export default function Workspace({ module: saved, uploadsEnabled }: { module: EditorModule; uploadsEnabled: boolean }) {
  const openId = useSelectedLayoutSegment();
  const [m, show] = useOptimistic(saved, (now, edit: (m: EditorModule) => EditorModule) => edit(now));
  const [, start] = useTransition();
  const [problem, setProblem] = useState<{ page: string | null; text: string } | null>(null);
  const lesson = m.lessons.find((l) => l.id === openId) ?? null;

  useNoStrayDrops();
  // The uploads that this page shows itself. Below this width a sub module's page leaves the list out.
  useLayoutEffect(() => {
    const hasList = window.matchMedia("(min-width: 80rem)");
    const tell = () => showUploadsOnPage({ moduleId: saved.id, lessonId: hasList.matches ? null : openId });
    tell();
    hasList.addEventListener("change", tell);
    return () => {
      hasList.removeEventListener("change", tell);
      showUploadsOnPage(null);
    };
  }, [saved.id, openId]);

  const editor = useMemo(() => {
    const say = (text: string) => setProblem(text ? { page: openId, text } : null);
    return {
      module: m,
      lesson,
      uploadsEnabled,
      say,
      change: (edit: (m: EditorModule) => EditorModule, save: () => Promise<{ error?: string }>) =>
        start(async () => {
          show(edit);
          const result = await saveNow(save);
          say(result.error ?? "");
        }),
    };
  }, [m, lesson, openId, uploadsEnabled, show, start, setProblem]);

  return (
    <EditorContext value={editor}>
      <div className="sticky top-14 z-20 lg:top-16">
        <Bar />
        {/* Only on the page it's about */}
        {problem?.page === openId && (
          <div className="border-b border-line bg-surface px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1176px]">
              <Notice
                tone="error"
                action={
                  <button type="button" onClick={() => setProblem(null)} aria-label="Close message" className="-my-1 -mr-1.5 grid size-8 shrink-0 place-items-center rounded-lg hover:bg-white/15">
                    <Icon name="close" />
                  </button>
                }
              >
                {problem.text}
              </Notice>
            </div>
          </div>
        )}
      </div>
      {openId && !lesson ? (
        <Empty
          icon="video"
          title="This sub module isn't here any more"
          action={
            <Link href={editorPath(m.id)} className={button("primary")}>
              Open the module
            </Link>
          }
        >
          It was deleted, or moved to another module.
        </Empty>
      ) : (
        <div className={grid}>
          {lesson ? <LessonBanner key={lesson.id} lesson={lesson} /> : <ModuleBanner module={m} />}
          {/* Phones show one thing at a time: a sub module's page leaves the list out */}
          <div className={`relative col-start-2 mt-6 min-w-0 xl:col-start-4 xl:row-span-2 xl:row-start-1 xl:mt-9 ${lesson ? "max-xl:hidden" : ""}`}>
            <SubModules />
          </div>
          <div className="col-start-2 mt-6 min-w-0 space-y-6 xl:row-start-2 xl:mt-8">{lesson ? <LessonSections key={lesson.id} lesson={lesson} /> : <ModuleSections module={m} />}</div>
        </div>
      )}
    </EditorContext>
  );
}

/** Grey outline of the editor while the module loads */
export function WorkspaceSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-[57px] border-b border-line bg-surface" />
      <div className={grid}>
        <div className={`${bandClass} h-[480px] sm:h-[330px] xl:h-[290px]`} />
        <div className={`${card} relative col-start-2 mt-6 h-72 animate-pulse xl:col-start-4 xl:row-span-2 xl:row-start-1 xl:mt-9 xl:h-[440px]`} />
        <div className={`${card} col-start-2 mt-6 h-64 animate-pulse xl:row-start-2 xl:mt-8`} />
      </div>
    </div>
  );
}
