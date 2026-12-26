"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { removeVideo, saveLesson, videoPreview } from "@/app/(admin)/admin/content/actions";
import type { EditorLesson } from "@/lib/admin";
import { newest } from "@/lib/autosave";
import { titleFromFile } from "@/lib/content-order";
import { formatDuration } from "@/lib/course-meta";
import { addUploads, giveUpUpload, isSending, pauseUpload, resumeUpload, timeLeft, uploadLine, useUpload, type UploadItem } from "@/lib/uploads";
import { FileButton, useDrop, useFileWindow } from "@/components/admin/files";
import { Button, Spinner } from "@/components/kit/controls";
import { Icon, PlayIcon } from "@/components/kit/icons";
import { ActionButton, ConfirmModal } from "@/components/kit/Modal";
import { Card, Meter, Notice } from "@/components/kit/ui";
import { Picture } from "@/components/learn/Art";
import { titleOf, useEditor } from "./context";

/** The sub module's video: drop a file, follow the upload, watch the result, replace or remove it */
export default function VideoCard({ lesson: l }: { lesson: EditorLesson }) {
  const { module: m, uploadsEnabled, change, say } = useEditor();
  const upload = useUpload(l.id);
  const [chosen, setChosen] = useState<File | null>(null);
  const [cancelling, setCancelling] = useState(false);
  /** Students keep this one while another is on its way */
  const hasVideo = l.status === "ready";
  const newestStatus = l.next === "none" ? l.status : l.next;

  function send(file: File) {
    const named = newest(titleOf(l.id), l.title);
    const title = named || titleFromFile(file.name);
    addUploads([{ lessonId: l.id, moduleId: m.id, title, replaces: hasVideo, file }]);
    // Not named yet: the file's name is a good start
    if (!named) change((x) => x, () => saveLesson(l.id, { title }));
  }
  const giveUp = () => void giveUpUpload(l.id).then((r) => r.error && say(r.error));

  const stopped = upload?.phase === "stopped" ? upload : null;
  const working = upload && isSending(upload) ? upload : upload?.phase === "processing" || (newestStatus === "processing" && !stopped) ? "preparing" : null;
  // Another try is needed: what happened, and what to do about it
  const problem = working ? null : stopped ? "stopped" : newestStatus === "uploading" ? "unfinished" : newestStatus === "failed" ? "failed" : null;

  return (
    <Card id="video-h" title="Video">
      <div className="space-y-4">
        {problem && (
          <Notice
            tone="error"
            action={
              <span className="-my-0.5 flex shrink-0 gap-2">
                {stopped && (
                  <Button size="sm" variant="inverse" onClick={() => resumeUpload(l.id)}>
                    Try again
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={giveUp}>
                  {problem === "failed" ? "OK" : "Give up"}
                </Button>
              </span>
            }
          >
            {problem === "stopped" && stopped?.error}
            {problem === "unfinished" && `The ${hasVideo ? "new video" : "video"} isn't fully uploaded, because its tab was closed. Choose the same file again and it carries on from there.`}
            {problem === "failed" && `The ${hasVideo ? "new video" : "video"} couldn't be prepared. Export it as an MP4 and upload it again.`}
            {hasVideo && " Students still see the current one."}
          </Notice>
        )}

        {/* Another player for another video: the one that was replaced is deleted */}
        {hasVideo && <Watch key={l.videoId} lesson={l} />}

        {working && <Progress upload={working === "preparing" ? null : working} pct={upload?.pct ?? 0} replaces={hasVideo} onCancel={() => setCancelling(true)} />}

        {hasVideo && !working && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-[14px] text-muted">Length {formatDuration(l.durationSec)}</p>
            <FileButton kind="video" size="sm" disabled={!uploadsEnabled} onFiles={([file]) => setChosen(file!)}>
              <Icon name="upload" /> Replace video
            </FileButton>
            <ActionButton
              variant="quiet"
              action={removeVideo.bind(null, l.id)}
              confirm={{ title: "Remove this video?", body: "The video is deleted for good. The sub module stays, and says “Video coming soon” if students can see it.", label: "Remove video", cancel: "Keep it" }}
            >
              Remove
            </ActionButton>
          </div>
        )}
        {!hasVideo && !working && <ChooseVideo onFile={send} />}
      </div>

      <ConfirmModal
        open={chosen !== null}
        onClose={() => setChosen(null)}
        confirm={{
          title: "Replace the current video?",
          body: `“${chosen?.name ?? ""}” takes its place once it's uploaded and ready to play. Until then students keep seeing the current one. After that it's deleted.`,
          label: "Replace video",
          cancel: "Keep the current one",
        }}
        onConfirm={() => {
          if (chosen) send(chosen);
          setChosen(null);
        }}
      />
      <ConfirmModal
        open={cancelling}
        onClose={() => setCancelling(false)}
        confirm={{ title: "Cancel this upload?", body: hasVideo ? "The current video stays as it is." : "The sub module stays, without a video.", label: "Cancel upload", cancel: "Keep uploading" }}
        onConfirm={() => {
          setCancelling(false);
          giveUp();
        }}
      />
    </Card>
  );
}

/** Where a video goes: click or drop */
function ChooseVideo({ onFile }: { onFile: (file: File) => void }) {
  const { uploadsEnabled, say } = useEditor();
  const [open, field] = useFileWindow("video", ([file]) => onFile(file!));
  const { over, drop } = useDrop("video", ([file]) => onFile(file!), say, uploadsEnabled);
  return (
    <>
      {!uploadsEnabled && <Notice>Video uploads aren&apos;t connected yet. Ask your developer to add the video service keys.</Notice>}
      {field}
      <button
        type="button"
        disabled={!uploadsEnabled}
        onClick={open}
        {...drop}
        className={`flex aspect-video max-h-72 w-full flex-col items-center justify-center rounded-lg border border-dashed px-6 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${over ? "border-fg bg-surface-2" : "border-[#a3a3a3] hover:border-fg hover:bg-surface-2/60"}`}
      >
        <Icon name="upload" className="size-6" stroke={1.2} />
        <span className="mt-3 text-[15px] font-medium">
          {/* There's nothing to drag on a phone */}
          <span className="[@media(hover:none)]:hidden">Drop the video here, or click to choose</span>
          <span className="[@media(hover:hover)]:hidden">Choose a video</span>
        </span>
        <span className="mt-1 text-[13px] text-muted">MP4, MOV, MKV or WebM</span>
      </button>
    </>
  );
}

/** How far a video is, in place of the drop area, or below the video that it replaces */
function Progress({ upload, pct, replaces, onCancel }: { /** Null once it's sent and being prepared */ upload: UploadItem | null; pct: number; replaces: boolean; onCancel: () => void }) {
  const title = upload ? uploadLine(upload) : "Preparing the video";
  const detail = !upload
    ? "It's being converted so it plays well on every device. This takes a few minutes, and you can leave this page."
    : upload.phase === "paused"
      ? "Continue whenever you like."
      : upload.phase === "waiting"
        ? "It starts after the other uploads."
        : [timeLeft(upload.left), "You can use other pages, just keep this tab open."].filter(Boolean).join(". ");
  return (
    <div className={`flex w-full flex-col items-center justify-center rounded-lg bg-surface-2 px-6 text-center ${replaces ? "py-6" : "aspect-video max-h-72"}`}>
      {replaces && <p className="mb-1 text-[13px] text-muted">New video</p>}
      <p role="status" className="text-[17px] font-semibold">
        {title}
      </p>
      <Meter value={pct / 100} label={title} className="mt-4 h-1.5 w-full max-w-xs" />
      <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-muted">
        {detail}
        {replaces && " Students keep seeing the current video until the new one is ready."}
      </p>
      {upload && (
        <div className="mt-4 flex gap-2">
          {upload.phase === "uploading" && (
            <Button size="sm" onClick={() => pauseUpload(upload.lessonId)}>
              <Icon name="pause" /> Pause
            </Button>
          )}
          {upload.phase === "paused" && (
            <Button size="sm" variant="primary" onClick={() => resumeUpload(upload.lessonId)}>
              Continue
            </Button>
          )}
          <Button size="sm" variant="quiet" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

/** The finished video, as students get it: its picture first, the player once play is pressed */
function Watch({ lesson: l }: { lesson: EditorLesson }) {
  const { say } = useEditor();
  const [src, setSrc] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Going to another page only hides this one, and a hidden video would keep talking
  useLayoutEffect(() => () => setSrc(null), []);

  const play = () =>
    start(async () => {
      const address = await videoPreview(l.id).catch(() => null);
      if (address) setSrc(address);
      else say("The video couldn't be opened. Try again in a minute.");
    });

  return (
    <div className="on-dark relative aspect-video overflow-hidden rounded-lg bg-black text-white">
      {src ? (
        <iframe src={src} title={`Video of ${l.title}`} className="absolute inset-0 size-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" onClick={play} disabled={pending} aria-label="Play the video" className="group absolute inset-0 size-full">
          <Picture src={l.picture ?? l.still} seed={l.id} dark />
          <span className="absolute inset-0 grid place-items-center bg-black/30 transition-colors group-hover:bg-black/20">
            <span className="grid size-16 place-items-center rounded-full bg-white text-fg transition-transform group-hover:scale-105">{pending ? <Spinner className="size-5" /> : <PlayIcon className="ml-0.5 size-6" />}</span>
          </span>
        </button>
      )}
    </div>
  );
}
