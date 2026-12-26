"use client";

import { useState, useTransition } from "react";
import { hideModule, publishLessons, publishModule, setLessonPublished } from "@/app/(admin)/admin/content/actions";
import type { EditorLesson, EditorModule } from "@/lib/admin";
import { newest, saveNow, useNewest, whenSaved } from "@/lib/autosave";
import { formatDuration } from "@/lib/course-meta";
import { goesLive } from "@/lib/lesson-state";
import { whoCanWatch } from "@/components/admin/plans";
import { Button } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { ConfirmModal, Modal } from "@/components/kit/Modal";
import { button } from "@/components/kit/styles";
import { Notice } from "@/components/kit/ui";
import { titleOf, useEditor, withLesson } from "./context";

/** Publishing and hiding, for a module and for its sub modules. Everything that goes live is named first. */

const nameOf = (l: EditorLesson) => newest(titleOf(l.id), l.title);

/** The sub modules that can go live, each with a tick */
function Ticks({ lessons, ticked, onChange }: { lessons: EditorLesson[]; ticked: Set<string>; onChange: (ticked: Set<string>) => void }) {
  const toggle = (id: string) => {
    const next = new Set(ticked);
    if (!next.delete(id)) next.add(id);
    onChange(next);
  };
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Sub modules to publish</legend>
      {lessons.length > 1 && (
        <label className="flex cursor-pointer items-center gap-3 px-4 pb-2.5 text-[13px] text-muted">
          <Tick
            checked={ticked.size === lessons.length}
            some={ticked.size > 0 && ticked.size < lessons.length}
            onChange={() => onChange(ticked.size === lessons.length ? new Set() : new Set(lessons.map((l) => l.id)))}
          />
          <span className="flex-1">All sub modules</span>
          <span>
            {ticked.size} of {lessons.length}
          </span>
        </label>
      )}
      <ul className="max-h-[min(300px,40svh)] divide-y divide-line overflow-y-auto rounded-xl border border-line">
        {lessons.map((l) => (
          <li key={l.id}>
            <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-[14px] transition-colors hover:bg-surface-2/60">
              <Tick checked={ticked.has(l.id)} onChange={() => toggle(l.id)} />
              <span className="min-w-0 flex-1 truncate font-medium">{nameOf(l)}</span>
              <span className="shrink-0 text-[13px] text-muted">{l.status === "ready" ? formatDuration(l.durationSec) : "No video yet"}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function Tick({ some = false, ...props }: { some?: boolean; checked: boolean; onChange: () => void }) {
  return (
    <input
      {...props}
      type="checkbox"
      ref={(el) => {
        if (el) el.indeterminate = some;
      }}
      className="size-4 shrink-0 cursor-pointer accent-fg"
    />
  );
}

/**
 * "Publish module" while it's hidden: shows what will go live, does it, and offers a look at the result. "Hide" once
 * it's live. One component for both, so the last dialog stays open while the module changes from one to the other.
 */
export function ModuleSwitch({ module: m, button: hasButton }: { module: EditorModule; button: boolean }) {
  const { change } = useEditor();
  const [step, setStep] = useState<"ask" | "done" | "hide" | null>(null);
  const [ticked, setTicked] = useState(new Set<string>());
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const title = useNewest(titleOf(m.id), m.title);
  const close = () => setStep(null);

  const possible = m.lessons.filter((l) => nameOf(l) && (l.published || l.status === "ready"));
  const waiting = m.lessons.filter((l) => !possible.includes(l));

  const ask = async () => {
    setError("");
    await whenSaved();
    setTicked(new Set(goesLive(m.lessons.map((l) => ({ ...l, title: nameOf(l) }))).map((l) => l.id)));
    setStep("ask");
  };
  const publish = () =>
    start(async () => {
      const result = await saveNow(() => publishModule(m.id, [...ticked]));
      if (result.error) setError(result.error);
      else setStep("done");
    });

  return (
    <>
      {hasButton &&
        (m.published ? (
          <Button size="sm" variant="quiet" onClick={() => setStep("hide")}>
            {/* One element, or the button would put a gap between the words */}
            <span>
              Hide<span className="max-md:sr-only"> module</span>
            </span>
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={() => void ask()}>
            <span>
              Publish<span className="max-md:sr-only"> module</span>
            </span>
          </Button>
        ))}

      <Modal open={step === "ask" && !title} onClose={close} title="Give the module a title first" description="Students find a module by its title. Type it at the top of the module's page, then publish.">
        <div className="flex justify-end">
          <Button variant="primary" onClick={close} data-autofocus>
            OK
          </Button>
        </div>
      </Modal>

      <Modal
        open={step === "ask" && Boolean(title)}
        onClose={close}
        title={`Publish “${title}”?`}
        description={possible.length ? "Students will see the module, with the sub modules you tick here." : "It has no finished videos yet. Students will see its page, and read that the videos are on their way."}
      >
        <div className="space-y-4">
          {error && <Notice tone="error">{error}</Notice>}
          {possible.length > 0 && <Ticks lessons={possible} ticked={ticked} onChange={setTicked} />}
          {waiting.length > 0 && (
            <p className="text-[13px] leading-relaxed text-muted">
              {waiting.length === 1 ? "1 stays" : `${waiting.length} stay`} hidden until {waiting.length === 1 ? "it has" : "they have"} a title and a finished video: <span className="line-clamp-2">{waiting.map((l) => nameOf(l) || "Untitled").join(", ")}</span>
            </p>
          )}
          {!m.picture && <p className="text-[13px] leading-relaxed text-muted">There&apos;s no background picture yet. You can add one now or later.</p>}
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={close}>Not yet</Button>
          <Button variant="primary" onClick={publish} pending={pending} data-autofocus>
            Publish module
          </Button>
        </div>
      </Modal>

      <Modal open={step === "done"} onClose={close} title={`“${title}” is live`} description={`Students can see it now. Who can watch: ${whoCanWatch(m.minTier).toLowerCase()}.`}>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={close} data-autofocus>
            Done
          </Button>
          <a href={`/admin/preview?module=${m.id}`} target="_blank" onClick={close} className={button("primary")}>
            <Icon name="view" /> See it as a student
          </a>
        </div>
      </Modal>

      <ConfirmModal
        open={step === "hide"}
        onClose={close}
        confirm={{ title: `Hide “${title}”?`, body: "Students won't see it until you publish it again. Nothing is deleted, and their progress is kept.", label: "Hide module", cancel: "Keep it live" }}
        onConfirm={() => {
          close();
          change(
            (x) => ({ ...x, published: false }),
            () => hideModule(m.id),
          );
        }}
      />
    </>
  );
}

/** Publish or hide one sub module of a module that's live */
export function LessonSwitch({ lesson: l }: { lesson: EditorLesson }) {
  const { change, say } = useEditor();
  const [asking, setAsking] = useState(false);
  const title = useNewest(titleOf(l.id), l.title);
  const set = (published: boolean) => change(withLesson(l.id, { published }), () => setLessonPublished(l.id, published));

  if (l.published)
    return (
      <Button size="sm" variant="quiet" onClick={() => set(false)}>
        Hide
      </Button>
    );
  return (
    <>
      <Button size="sm" variant="primary" onClick={() => (!title ? say("Give it a title first.") : l.status === "ready" ? void whenSaved().then(() => set(true)) : setAsking(true))}>
        Publish
      </Button>
      <ConfirmModal
        open={asking}
        onClose={() => setAsking(false)}
        confirm={{ title: "Publish it without a video?", body: `“${title}” has no finished video yet. Students will see “Video coming soon”.`, label: "Publish anyway", cancel: "Keep it hidden" }}
        onConfirm={() => {
          setAsking(false);
          set(true);
        }}
      />
    </>
  );
}

/** For finished videos that are still hidden in a live module: name them, then publish the ticked ones */
export function PublishFinished({ lessons }: { lessons: EditorLesson[] }) {
  const { module: m, change } = useEditor();
  const [ticked, setTicked] = useState<Set<string> | null>(null);
  const close = () => setTicked(null);
  const [only] = lessons;
  return (
    <>
      <Button size="sm" onClick={() => void whenSaved().then(() => setTicked(new Set(lessons.map((l) => l.id))))}>
        Publish
      </Button>
      <Modal
        open={ticked !== null}
        onClose={close}
        title={lessons.length === 1 && only ? `Publish “${nameOf(only)}”?` : "Which ones do you want to publish?"}
        description={lessons.length === 1 ? "Students can see it right away." : "Students can see them right away."}
      >
        {ticked && lessons.length > 1 && <Ticks lessons={lessons} ticked={ticked} onChange={setTicked} />}
        <div className={`flex flex-col-reverse gap-2 sm:flex-row sm:justify-end ${lessons.length > 1 ? "mt-5" : ""}`}>
          <Button onClick={close}>Not yet</Button>
          <Button
            variant="primary"
            data-autofocus
            disabled={!ticked?.size}
            onClick={() => {
              const ids = [...(ticked ?? [])];
              close();
              change(
                (x) => ({ ...x, lessons: x.lessons.map((l) => (ids.includes(l.id) ? { ...l, published: true } : l)) }),
                () => publishLessons(m.id, ids),
              );
            }}
          >
            {!ticked || ticked.size <= 1 ? "Publish video" : `Publish ${ticked.size} videos`}
          </Button>
        </div>
      </Modal>
    </>
  );
}
