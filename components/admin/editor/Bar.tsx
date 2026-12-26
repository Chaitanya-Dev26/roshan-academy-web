"use client";

import Link from "next/link";
import { saveAll, saveState, useNewest, useSaveState, whenSaved } from "@/lib/autosave";
import { Button, Spinner } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";
import { Status, StatusMark } from "@/components/kit/ui";
import { editorPath, titleOf, useEditor } from "./context";
import { LessonSwitch, ModuleSwitch } from "./Publish";

/** What happens to everything that's typed or changed here */
export const howItSaves = (live: boolean) => (live ? "Saves by itself. Students see changes right away." : "Saves by itself. Students can't see it yet.");

/** Always in view while editing: the way back, whether everything is saved, and whether students can see it */
export default function Bar() {
  const { module: m, lesson: l } = useEditor();
  const moduleTitle = useNewest(titleOf(m.id), m.title) || "Untitled module";
  const live = m.published && (!l || l.published);
  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        <Link href={l ? editorPath(m.id) : "/admin/content"} className="group flex min-w-0 items-center gap-1.5 rounded text-[14px] font-medium">
          <Icon name="left" className="size-3.5" stroke={1.6} />
          <span className="truncate underline-offset-4 group-hover:underline">{l ? moduleTitle : "Modules"}</span>
        </Link>
        <SaveLight live={live} />
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <Status state={live ? "on" : "off"}>{live ? "Live" : "Hidden"}</Status>
          <Preview />
          {l && m.published && <LessonSwitch lesson={l} />}
          <ModuleSwitch module={m} button={!(l && m.published)} />
        </div>
      </div>
    </div>
  );
}

function SaveLight({ live }: { live: boolean }) {
  const { phase, error } = useSaveState();
  if (phase === "failed")
    return (
      <span role="alert" className="flex min-w-0 items-center gap-2 text-[13px] font-medium">
        <StatusMark state="alert" />
        <span className="truncate max-md:sr-only">{error}</span>
        <Button size="sm" onClick={saveAll}>
          Try again
        </Button>
      </span>
    );
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-muted">
      {phase === "saving" ? (
        <>
          <Spinner className="size-3" /> Saving…
        </>
      ) : phase === "saved" ? (
        <>
          <Icon name="check" className="size-3.5" stroke={1.8} />
          <span>
            Saved<span className="max-sm:hidden">{live && " and live"}</span>
          </span>
        </>
      ) : (
        <span className="max-xl:hidden">{howItSaves(live)}</span>
      )}
    </span>
  );
}

/** The student's page in a new tab, so uploads in this one keep going */
function Preview() {
  const { module: m, lesson: l, say } = useEditor();
  const title = useNewest(titleOf(m.id), m.title);
  const href = `/admin/preview?module=${m.id}${l ? `&lesson=${l.id}` : ""}`;
  return (
    <a
      href={href}
      target="_blank"
      onClick={(e) => {
        if (!title) {
          e.preventDefault();
          say("Give the module a title first, then you can preview it.");
        } else if (saveState().phase === "saving") {
          // A hidden module's address follows its title: open the tab now, and go there once that's saved
          e.preventDefault();
          const tab = window.open("", "_blank");
          void whenSaved().then(() => tab?.location.replace(href));
        }
      }}
      className={`${button("secondary", "sm")} max-sm:size-9 max-sm:px-0`}
    >
      <Icon name="view" /> <span className="max-sm:sr-only">Preview</span>
    </a>
  );
}
