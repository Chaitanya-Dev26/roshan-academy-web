"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addResource, removeVideo, setLessonPublished, setModulePublished, updateLesson } from "@/app/(admin)/admin/content/actions";
import { formatDuration, type VideoStatus } from "@/lib/course-meta";
import { addUploads, isSending, pauseUpload, resumeUpload, timeLeft, useUpload, watchVideos } from "@/lib/uploads";
import { Button, Select, SwitchField, TextArea, TextField } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { ActionButton, ConfirmModal } from "@/components/kit/Modal";
import { Meter, Notice } from "@/components/kit/ui";
import { PublishSwitch } from "./ContentBoard";
import { SaveRow } from "@/components/kit/SaveRow";
import { PageAddress } from "./ModuleSettings";
import { DropArea } from "./UploadButton";

type Values = { id: string; title: string; slug: string; description: string; isFreePreview: boolean; moduleId: string; moduleSlug: string };

export function LessonForm({ lesson: l, modules }: { lesson: Values; modules: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState(updateLesson.bind(null, l.id), undefined);
  return (
    <form action={action} className="space-y-5">
      <TextField label="Title" name="title" required minLength={2} maxLength={120} defaultValue={l.title} />
      <TextArea label="Description" name="description" rows={5} maxLength={2000} defaultValue={l.description} hint="Shown under the video." />
      <Select label="Module" name="moduleId" defaultValue={l.moduleId} options={modules.map((m, i) => ({ value: m.id, label: `${i + 1}. ${m.title}` }))} />
      <SwitchField label="Free preview" name="isFreePreview" defaultChecked={l.isFreePreview} hint="Anyone with an account can watch it, even without a plan." />
      <PageAddress slug={l.slug} prefix={`/learn/${l.moduleSlug}/`} />
      <SaveRow state={state} pending={pending} />
    </form>
  );
}

/** Live / Draft for the page heading, asking first when a lesson has no video */
export function PublishControl({ kind, id, title, published, hasVideo = true }: { kind: "module" | "lesson"; id: string; title: string; published: boolean; hasVideo?: boolean }) {
  const [on, setOn] = useState(published);
  const [seen, setSeen] = useState(published);
  const [asking, setAsking] = useState(false);
  if (seen !== published) {
    setSeen(published);
    setOn(published);
  }
  async function save(next: boolean) {
    setOn(next);
    const result = await (kind === "module" ? setModulePublished : setLessonPublished)(id, next).catch(() => ({ error: "x" }));
    if (result.error) setOn(!next);
  }
  return (
    <>
      <PublishSwitch title={title} on={on} onChange={(next) => (next && !hasVideo ? setAsking(true) : void save(next))} />
      <ConfirmModal
        open={asking}
        onClose={() => setAsking(false)}
        confirm={{ title: "Publish without a video?", body: "This lesson has no video ready yet. Students will see it with “Video coming soon”.", label: "Publish anyway", cancel: "Keep as draft" }}
        onConfirm={() => {
          setAsking(false);
          void save(true);
        }}
      />
    </>
  );
}

/** The lesson's video: drop a file, follow the upload, watch the result, replace or remove it */
export function LessonVideo({
  lessonId,
  moduleId,
  title,
  enabled,
  status,
  durationSec,
  embedSrc,
}: {
  lessonId: string;
  moduleId: string;
  title: string;
  enabled: boolean;
  status: VideoStatus;
  durationSec: number | null;
  /** Signed player address, when the video is ready */
  embedSrc: string | null;
}) {
  const upload = useUpload(lessonId);
  const replace = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<File | null>(null);
  const send = (file: File) => addUploads([{ lessonId, moduleId, title, file }]);

  useEffect(() => {
    if (enabled && (status === "processing" || status === "uploading")) watchVideos([lessonId]);
  }, [enabled, status, lessonId]);

  const sending = upload && isSending(upload);
  const preparing = !sending && (upload?.phase === "processing" || (status === "processing" && upload?.phase !== "stopped"));

  if (sending) {
    const paused = upload.phase === "paused";
    return (
      <Working
        title={upload.phase === "waiting" ? "Waiting for the other uploads" : paused ? `Paused at ${Math.floor(upload.pct)}%` : `Uploading ${Math.floor(upload.pct)}%`}
        detail={paused ? "Continue whenever you like." : [timeLeft(upload.left), "You can use other pages, just keep this tab open."].filter(Boolean).join(". ")}
        value={upload.pct / 100}
      >
        {upload.phase === "uploading" && (
          <Button size="sm" onClick={() => pauseUpload(lessonId)}>
            <Icon name="pause" /> Pause
          </Button>
        )}
        {paused && (
          <Button size="sm" variant="primary" onClick={() => resumeUpload(lessonId)}>
            Continue
          </Button>
        )}
      </Working>
    );
  }
  if (preparing) return <Working title="Preparing the video" detail="It's being converted so it plays well on every device. This takes a few minutes, and you can leave this page." value={(upload?.pct ?? 0) / 100} />;

  if (status === "ready" && embedSrc) {
    return (
      <div>
        <div className="overflow-hidden rounded-lg bg-black">
          <iframe src={embedSrc} title={`Preview of ${title}`} className="block aspect-video w-full border-0" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <p className="mr-auto text-[14px] text-muted">Length {formatDuration(durationSec)}</p>
          <input
            ref={replace}
            type="file"
            accept="video/*,.mkv,.mov,.mp4,.webm,.avi,.m4v"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) setChosen(f);
            }}
          />
          <Button size="sm" disabled={!enabled} onClick={() => replace.current?.click()}>
            <Icon name="upload" /> Replace video
          </Button>
          <ActionButton
            variant="quiet"
            action={removeVideo.bind(null, lessonId)}
            confirm={{ title: "Remove this video?", body: "It's deleted for good. The lesson stays, and shows “Video coming soon” if it's live.", label: "Remove video", cancel: "Keep it" }}
          >
            Remove
          </ActionButton>
        </div>
        <ConfirmModal
          open={chosen !== null}
          onClose={() => setChosen(null)}
          confirm={{ title: "Replace the current video?", body: `The current video is deleted and “${chosen?.name ?? ""}” is uploaded in its place.`, label: "Replace video", cancel: "Keep the current one" }}
          onConfirm={() => {
            if (chosen) send(chosen);
            setChosen(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!enabled && <Notice>Video uploads aren&apos;t connected yet. Ask your developer to add the video service keys.</Notice>}
      {upload?.phase === "stopped" ? (
        <Notice
          tone="error"
          action={
            <Button size="sm" variant="inverse" onClick={() => resumeUpload(lessonId)}>
              Try again
            </Button>
          }
        >
          {upload.error}
        </Notice>
      ) : status === "uploading" ? (
        <Notice tone="error">The last upload didn&apos;t finish, because its tab was closed. Choose the same file again and it carries on from where it stopped.</Notice>
      ) : (
        status === "failed" && <Notice tone="error">This video couldn&apos;t be prepared. Export it as an MP4 and upload it again.</Notice>
      )}
      <DropArea onFiles={(f) => f[0] && send(f[0])} disabled={!enabled} className="aspect-video max-h-80">
        <Icon name="upload" className="size-6" stroke={1.2} />
        <span className="mt-3 text-[15px] font-medium">Drop the video here, or click to choose</span>
        <span className="mt-1 text-[13px] text-muted">MP4, MOV, MKV or WebM</span>
      </DropArea>
    </div>
  );
}

function Working({ title, detail, value, children }: { title: string; detail: string; value: number; children?: React.ReactNode }) {
  return (
    <div className="flex aspect-video max-h-80 w-full flex-col items-center justify-center rounded-lg bg-surface-2 px-6 text-center">
      <p role="status" className="text-[17px] font-semibold">
        {title}
      </p>
      <Meter value={value} label={title} className="mt-4 h-1.5 w-full max-w-xs" />
      <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-muted">{detail}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** Add a download link to a lesson */
export function ResourceForm({ lessonId }: { lessonId: string }) {
  const [state, action, pending] = useActionState(addResource.bind(null, lessonId), undefined);
  const form = useRef<HTMLFormElement>(null);
  // Each result is a new object, so this empties the fields after every added link
  useEffect(() => {
    if (state?.saved) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="space-y-4">
      {state?.error && !pending && <Notice tone="error">{state.error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="title" required minLength={2} maxLength={120} placeholder="e.g. Candlestick cheat sheet (PDF)" />
        <TextField label="Link" name="url" type="url" required placeholder="https://drive.google.com/…" />
      </div>
      <p className="text-[13px] leading-relaxed text-muted">Use a Google Drive or Dropbox link, shared as “Anyone with the link”.</p>
      <Button type="submit" size="sm" pending={pending}>
        {!pending && <Icon name="plus" />} Add download
      </Button>
    </form>
  );
}
