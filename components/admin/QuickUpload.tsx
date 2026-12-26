"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createLessons } from "@/app/(admin)/admin/content/actions";
import { saveNow } from "@/lib/autosave";
import { byName, titleFromFile } from "@/lib/content-order";
import { numbers } from "@/lib/lesson-state";
import { addUploads } from "@/lib/uploads";
import { Button, Spinner } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { Modal } from "@/components/kit/Modal";
import { Notice } from "@/components/kit/ui";
import { editorPath } from "./editor/context";
import { useFileWindow } from "./files";
import { NewModuleButton } from "./NewModule";

/** "Upload videos" away from the modules: pick the module, choose the files, and its page opens with the uploads running */
export default function QuickUpload({ modules, enabled }: { modules: { id: string; title: string; published: boolean }[]; enabled: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const number = numbers(modules);
  const [openFiles, field] = useFileWindow(
    "video",
    (chosen) =>
      start(async () => {
        const files = chosen.toSorted(byName);
        const result = await saveNow(() => createLessons(target, files.map((f) => titleFromFile(f.name))));
        if (!("ok" in result) || !result.ok) return setError(result.error);
        addUploads(result.lessons.map((l, i) => ({ lessonId: l.id, moduleId: target, title: l.title, file: files[i]! })));
        setOpen(false);
        router.push(editorPath(target));
      }),
    true,
  );

  return (
    <>
      <Button
        variant="primary"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        <Icon name="upload" /> Upload videos
      </Button>
      {field}
      <Modal open={open} onClose={() => setOpen(false)} title="Which module are they for?" description="Then choose your videos. Each one becomes a sub module.">
        <div className="space-y-4">
          {!enabled && <Notice>Video uploads aren&apos;t connected yet. Ask your developer to add the video service keys.</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
          {modules.length > 0 && (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {modules.map((m, i) => (
                <li key={m.id}>
                  <button
                    type="button"
                    disabled={!enabled || pending}
                    onClick={() => {
                      setTarget(m.id);
                      openFiles();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-medium transition-colors hover:bg-surface-2/60 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="w-4 shrink-0 font-normal text-muted">{number[i]}</span>
                    <span className="min-w-0 flex-1 truncate">{m.title}</span>
                    {!m.published && <span className="shrink-0 text-[13px] font-normal text-muted">Hidden</span>}
                    {pending && target === m.id ? <Spinner /> : <Icon name="right" className="size-3 text-fg/50" stroke={1.6} />}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between gap-4 text-[14px] text-muted">
            For something new?
            <NewModuleButton />
          </div>
        </div>
      </Modal>
    </>
  );
}
