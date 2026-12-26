"use client";

import { useRef, useState } from "react";
import { createLessons } from "@/app/(admin)/admin/content/actions";
import { byName, fileSize, titleFromFile } from "@/lib/content-order";
import { addUploads } from "@/lib/uploads";
import { Button, Select } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { Modal } from "@/components/kit/Modal";
import { button, field, type ButtonSize, type ButtonVariant } from "@/components/kit/styles";
import { Notice } from "@/components/kit/ui";

export const VIDEO_TYPES = "video/*,.mkv,.mov,.mp4,.webm,.avi,.m4v";
const isVideo = (f: File) => f.type.startsWith("video/") || /\.(mkv|mov|mp4|webm|avi|m4v)$/i.test(f.name);

type Picked = { key: string; file: File; title: string };

/** Big area to drop files on, or click to choose them */
export function DropArea({ onFiles, multiple = false, children, className = "", disabled = false }: { onFiles: (files: File[]) => void; multiple?: boolean; children: React.ReactNode; className?: string; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={VIDEO_TYPES}
        multiple={multiple}
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const files = [...e.dataTransfer.files].filter(isVideo);
          if (!disabled && files.length) onFiles(multiple ? files : files.slice(0, 1));
        }}
        className={`flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-6 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${over ? "border-fg bg-surface-2" : "border-[#a3a3a3] hover:border-fg hover:bg-surface-2/60"} ${className}`}
      >
        {children}
      </button>
    </>
  );
}

/**
 * "Upload videos": pick several files, check their names, choose the module. Each file becomes a draft lesson at
 * the end of that module, and the uploads carry on in the tray.
 */
export default function UploadButton({
  modules,
  moduleId,
  enabled,
  label = "Upload videos",
  variant = "primary",
  size = "md",
}: {
  modules: { id: string; title: string }[];
  /** Chosen to start with */
  moduleId?: string;
  /** False until the video service is connected */
  enabled: boolean;
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState(moduleId ?? modules[0]?.id ?? "");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function add(files: File[]) {
    setError("");
    setPicked((p) => {
      const have = new Set(p.map((x) => x.key));
      const more = [...files]
        .sort(byName)
        .map((file) => ({ key: `${file.name}-${file.size}-${file.lastModified}`, file, title: titleFromFile(file.name) }))
        .filter((x) => !have.has(x.key));
      return [...p, ...more];
    });
  }

  async function start() {
    setBusy(true);
    setError("");
    const res = await createLessons(target, picked.map((p) => p.title)).catch(() => ({ ok: false as const, error: "Couldn't reach the server. Check your connection and try again." }));
    setBusy(false);
    if (!res.ok) return setError(res.error);
    addUploads(res.lessons.map((l, i) => ({ lessonId: l.id, moduleId: target, title: l.title, file: picked[i]!.file })));
    setPicked([]);
    setOpen(false);
  }

  const size_ = picked.reduce((s, p) => s + p.file.size, 0);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={() => {
          setTarget(moduleId ?? (target || modules[0]?.id || ""));
          setError("");
          setOpen(true);
        }}
      >
        <Icon name="upload" /> {label}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} wide title="Upload videos" description="Each video becomes a draft lesson. Students see it once you publish it.">
        <div className="space-y-5">
          {!enabled && <Notice>Video uploads aren&apos;t connected yet, so files can&apos;t be sent. Ask your developer to add the video service keys.</Notice>}
          {modules.length === 0 ? (
            <Notice>Create a module first. Lessons always belong to a module.</Notice>
          ) : (
            <>
              <DropArea multiple onFiles={add} disabled={!enabled} className={picked.length ? "py-5" : "py-10"}>
                <Icon name="upload" className="size-6" stroke={1.2} />
                <span className="mt-3 text-[15px] font-medium">{picked.length ? "Add more videos" : "Drop videos here, or click to choose"}</span>
                {!picked.length && <span className="mt-1 text-[13px] text-muted">MP4, MOV, MKV or WebM. You can pick several at once.</span>}
              </DropArea>

              {picked.length > 0 && (
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {picked.map((p, i) => (
                    <li key={p.key} className="flex items-center gap-2 py-2 pl-4 pr-2">
                      <span className="w-5 shrink-0 text-[13px] text-muted">{i + 1}</span>
                      <label className="min-w-0 flex-1">
                        <span className="sr-only">Lesson title for {p.file.name}</span>
                        <input value={p.title} maxLength={120} onChange={(e) => setPicked((all) => all.map((x) => (x.key === p.key ? { ...x, title: e.target.value } : x)))} className={`${field} h-9`} />
                      </label>
                      <span className="hidden w-16 shrink-0 text-right text-[13px] text-muted sm:block">{fileSize(p.file.size)}</span>
                      <button type="button" aria-label={`Remove ${p.title}`} onClick={() => setPicked((all) => all.filter((x) => x.key !== p.key))} className={button("quiet", "icon")}>
                        <Icon name="close" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <Select label="Add to module" value={target} onChange={(e) => setTarget(e.target.value)} options={modules.map((m, i) => ({ value: m.id, label: `${i + 1}. ${m.title}` }))} />
              {error && <Notice tone="error">{error}</Notice>}
              <div className="flex flex-col-reverse items-center justify-end gap-3 sm:flex-row">
                {picked.length > 0 && <p className="text-[13px] text-muted sm:mr-auto">{fileSize(size_)} in total</p>}
                <Button onClick={() => setOpen(false)} className="max-sm:w-full">
                  Cancel
                </Button>
                <Button variant="primary" onClick={start} pending={busy} disabled={!enabled || picked.length === 0 || picked.some((p) => p.title.trim().length < 2)} className="max-sm:w-full">
                  {picked.length > 1 ? `Upload ${picked.length} videos` : "Upload video"}
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
