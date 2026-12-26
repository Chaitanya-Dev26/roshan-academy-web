"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteLesson, deleteResource, placeLesson, saveLesson, saveResource } from "@/app/(admin)/admin/content/actions";
import type { EditorLesson } from "@/lib/admin";
import { saveNow, useNewest } from "@/lib/autosave";
import { watchTime } from "@/lib/course-meta";
import { numbers } from "@/lib/lesson-state";
import { thenLeave, useServerForm } from "@/lib/reach";
import { moveUpload, removeUpload } from "@/lib/uploads";
import { Button, Select, SwitchField, TextField } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { ActionButton } from "@/components/kit/Modal";
import { card } from "@/components/kit/styles";
import { Card, Notice } from "@/components/kit/ui";
import Banner from "./Banner";
import { editorPath, titleOf, useEditor, withLesson } from "./context";
import { useLessonText } from "./fields";
import MoreOptions, { DeleteOption, PageAddress } from "./MoreOptions";
import { useAddSubModules } from "./SubModules";
import VideoCard from "./VideoCard";

/** One sub module: its picture, title and description on top, then its video and everything that goes with it */

export function LessonBanner({ lesson: l }: { lesson: EditorLesson }) {
  const { module: m } = useEditor();
  const title = useLessonText(l, "title");
  const description = useLessonText(l, "description");
  const all = numbers(m.lessons, !m.published);
  const number = all[m.lessons.findIndex((x) => x.id === l.id)];
  return (
    <Banner
      kind="lesson"
      id={l.id}
      picture={l.picture}
      still={l.still}
      title={title}
      description={description}
      above={number ? `Sub module ${number} of ${Math.max(0, ...all.map((n) => n ?? 0))}` : "Hidden sub module"}
      live={m.published && l.published}
      hints={{
        title: "Sub module title",
        description: "What does this video cover?",
        add: "Add picture",
        picture: "Choose a wide JPG or PNG without text. Students see it in black and white: in the list of videos, and before the video starts.",
        removed: l.still ? "Students see a frame from the video instead." : "Students see a simple drawing instead.",
      }}
    >
      {l.durationSec ? <p className="mt-4 text-[14px] text-white/85">{watchTime(l.durationSec)} of video</p> : null}
    </Banner>
  );
}

export function LessonSections({ lesson: l }: { lesson: EditorLesson }) {
  const { module: m, change } = useEditor();
  const at = m.lessons.findIndex((x) => x.id === l.id);
  return (
    <>
      <VideoCard lesson={l} />

      <div className={`${card} p-5`}>
        <SwitchField
          label="Free preview"
          hint="Anyone with an account can watch this one, even without a plan."
          checked={l.isFreePreview}
          onChange={(e) => {
            const isFreePreview = e.target.checked;
            change(withLesson(l.id, { isFreePreview }), () => saveLesson(l.id, { isFreePreview }));
          }}
        />
      </div>

      <Downloads lesson={l} />

      <MoreOptions>
        {m.others.length > 0 && <Move lesson={l} />}
        <PageAddress key={l.slug} slug={l.slug} prefix={`/learn/${m.slug}/`} live={l.published} save={(slug) => saveLesson(l.id, { slug })} />
        <DeleteOption
          what="sub module"
          detail={m.published && l.published ? "To keep it but not show it to students, use “Hide” at the top." : "Students can't see it right now."}
          confirm={{ title: `Delete “${l.title || "Untitled"}”?`, body: "Its video, picture, downloads and every student's progress and notes on it are deleted too. It can't be undone.", label: "Delete sub module", cancel: "Keep it" }}
          action={() => thenLeave(() => deleteLesson(l.id), () => removeUpload(l.id))}
        />
      </MoreOptions>

      <nav aria-label="Sub modules before and after" className="flex items-center justify-between gap-4 border-t border-line pt-5">
        <Step lesson={m.lessons[at - 1]} dir="left" />
        {m.lessons[at + 1] ? <Step lesson={m.lessons[at + 1]} dir="right" /> : <AddNext />}
      </nav>
    </>
  );
}

function Step({ lesson, dir }: { lesson: EditorLesson | undefined; dir: "left" | "right" }) {
  const { module: m } = useEditor();
  const title = useNewest(titleOf(lesson?.id ?? ""), lesson?.title ?? "");
  if (!lesson) return <span />;
  return (
    <Link href={editorPath(m.id, lesson.id)} className={`group flex min-w-0 max-w-[48%] items-center gap-3 rounded ${dir === "right" ? "flex-row-reverse text-right" : ""}`}>
      <Icon name={dir} className="text-fg/60" stroke={1.6} />
      <span className="min-w-0">
        <span className="block text-[13px] text-muted">{dir === "left" ? "Previous" : "Next"}</span>
        <span className="block truncate text-[14px] font-semibold underline-offset-4 group-hover:underline">{title || "Untitled"}</span>
      </span>
    </Link>
  );
}

/** After the last one: straight on to the next */
function AddNext() {
  const { adding, addOne } = useAddSubModules();
  return (
    <Button onClick={addOne} pending={adding}>
      {!adding && <Icon name="plus" />} Add the next sub module
    </Button>
  );
}

/** To the end of another module. Choosing one only says what will happen, the button does it. */
function Move({ lesson: l }: { lesson: EditorLesson }) {
  const { module: m } = useEditor();
  const router = useRouter();
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const to = m.others.find((x) => x.id === target);

  const move = () =>
    start(async () => {
      const result = await saveNow(() => placeLesson(l.id, target, 1000));
      if (result.error) return setError(result.error);
      moveUpload(l.id, target);
      router.push(editorPath(target, l.id));
    });

  return (
    <div>
      <div className="flex items-end gap-2">
        <Select
          label="Move to another module"
          className="min-w-0 flex-1"
          value={target}
          onChange={(e) => {
            setError("");
            setTarget(e.target.value);
          }}
          options={[{ value: "", label: "Choose a module" }, ...m.others.map((x) => ({ value: x.id, label: x.title }))]}
        />
        <Button onClick={move} disabled={!to} pending={pending}>
          Move
        </Button>
      </div>
      <p role={error ? "alert" : undefined} className={`mt-1.5 text-[13px] leading-relaxed ${error ? "font-medium" : "text-muted"}`}>
        {error || (to && m.published && l.published && !to.published ? `“${to.title}” is hidden, so students can't see this one until you publish it there.` : "It goes to the end of that module, with its video, picture and downloads.")}
      </p>
    </div>
  );
}

function Downloads({ lesson: l }: { lesson: EditorLesson }) {
  /** The one whose form is open, or "new" */
  const [open, setOpen] = useState<string | null>(null);
  const close = () => setOpen(null);
  return (
    <Card
      id="downloads-h"
      title="Downloads"
      description="Links to files students can open beside the video, like a PDF on Google Drive."
      actions={
        open !== "new" && (
          <Button size="sm" onClick={() => setOpen("new")}>
            <Icon name="plus" /> Add download
          </Button>
        )
      }
      className={open !== "new" && l.resources.length === 0 ? "[&>div:last-child]:p-0 [&>div:last-child]:pb-5" : ""}
    >
      {l.resources.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {l.resources.map((r) =>
            open === r.id ? (
              <li key={r.id} className="p-4">
                <DownloadForm lessonId={l.id} resource={r} onDone={close} />
              </li>
            ) : (
              <li key={r.id} className="flex items-center gap-1 py-2 pl-4 pr-2">
                <Icon name="file" className="mr-2 text-fg/60" />
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate rounded text-[14px] font-medium underline-offset-4 hover:underline">
                  {r.title}
                </a>
                <Button variant="quiet" size="icon" aria-label={`Change ${r.title}`} title="Change" onClick={() => setOpen(r.id)}>
                  <Icon name="edit" />
                </Button>
                <ActionButton action={deleteResource.bind(null, r.id)} variant="quiet" size="icon" label={`Remove ${r.title}`} confirm={{ title: `Remove “${r.title}”?`, body: "Students can't open it from here any more. The file itself stays where it is.", label: "Remove", cancel: "Keep it" }}>
                  <Icon name="trash" />
                </ActionButton>
              </li>
            ),
          )}
        </ul>
      )}
      {open === "new" && (
        <div className={l.resources.length > 0 ? "mt-5" : ""}>
          <DownloadForm lessonId={l.id} onDone={close} />
        </div>
      )}
    </Card>
  );
}

function DownloadForm({ lessonId, resource, onDone }: { lessonId: string; /** The one to change. Without it, a new one is added. */ resource?: EditorLesson["resources"][number]; onDone: () => void }) {
  const { state, pending, onSubmit } = useServerForm(async (s: Awaited<ReturnType<typeof saveResource>>, data: FormData) => {
    const result = await saveResource(lessonId, resource?.id ?? null, s, data);
    if (result?.saved) onDone();
    return result;
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {state?.error && !pending && <Notice tone="error">{state.error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="title" required minLength={2} maxLength={120} defaultValue={resource?.title} placeholder="e.g. Candlestick cheat sheet (PDF)" autoFocus />
        <TextField label="Link" name="url" required inputMode="url" defaultValue={resource?.url} placeholder="https://drive.google.com/…" />
      </div>
      <p className="text-[13px] leading-relaxed text-muted">On Google Drive or Dropbox, share the file as “Anyone with the link”. Otherwise students can&apos;t open it.</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" pending={pending}>
          {resource ? "Save" : "Add download"}
        </Button>
        <Button size="sm" variant="quiet" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
