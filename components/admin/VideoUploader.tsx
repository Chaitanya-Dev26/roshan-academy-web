"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Upload } from "tus-js-client";
import { checkVideoStatus, finishUpload, removeVideo, startUpload } from "@/app/(admin)/admin/content/actions";
import { Notice } from "@/components/auth/fields";
import { formatDuration, videoStatusLabels, type VideoStatus } from "@/lib/course-meta";
import { Button } from "./controls";

type Props = {
  lessonId: string;
  enabled: boolean;
  status: VideoStatus;
  encodeProgress: number;
  durationSec: number | null;
  thumbnailUrl: string | null;
};

const ACCEPT = "video/*,.mkv,.mov,.mp4,.webm,.avi,.m4v";

type Phase =
  | { kind: "idle" }
  | { kind: "uploading"; pct: number; paused: boolean }
  | { kind: "error"; message: string; canRetry: boolean };

/**
 * Uploads a lesson video straight from the browser to Bunny Stream with TUS (resumable),
 * using a short-lived signature from the server. Then polls the encoding status until it's ready.
 */
export default function VideoUploader({ lessonId, enabled, status, encodeProgress, durationSec, thumbnailUrl }: Props) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [live, setLive] = useState({ status, progress: encodeProgress });
  const [, startTransition] = useTransition();
  const uploadRef = useRef<Upload | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep in sync when the server sends newer props (after a refresh): adjust state during render
  const [seen, setSeen] = useState({ status, encodeProgress });
  if (seen.status !== status || seen.encodeProgress !== encodeProgress) {
    setSeen({ status, encodeProgress });
    setLive({ status, progress: encodeProgress });
  }

  // While Bunny is encoding, ask for the status every 5 seconds
  const encoding = live.status === "processing" && phase.kind !== "uploading";
  useEffect(() => {
    if (!encoding || !enabled) return;
    let stop = false;
    const tick = async () => {
      const next = await checkVideoStatus(lessonId).catch(() => null);
      if (stop || !next) return;
      setLive({ status: next.status as VideoStatus, progress: next.progress });
    };
    void tick();
    const t = setInterval(tick, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [encoding, enabled, lessonId]);

  // Warn before leaving the page mid-upload
  useEffect(() => {
    if (phase.kind !== "uploading") return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [phase.kind]);

  async function upload(file: File) {
    if (live.status === "ready" && !window.confirm("Replace the current video? The old one will be deleted.")) return;
    setPhase({ kind: "uploading", pct: 0, paused: false });

    const res = await startUpload(lessonId);
    if (!res.ok) {
      setPhase({ kind: "error", message: res.error, canRetry: false });
      return;
    }
    const { ticket, title } = res;
    const tus = await import("tus-js-client");

    const up = new tus.Upload(file, {
      endpoint: ticket.endpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000, 60000, 60000],
      chunkSize: 50 * 1024 * 1024,
      headers: {
        AuthorizationSignature: ticket.signature,
        AuthorizationExpire: String(ticket.expires),
        VideoId: ticket.videoId,
        LibraryId: ticket.libraryId,
      },
      metadata: { filetype: file.type || "video/mp4", title },
      // Don't retry auth / validation errors (except 409 conflict and 423 locked, per Bunny)
      onShouldRetry: (err) => {
        const code = err.originalResponse?.getStatus() ?? 0;
        return !(code >= 400 && code < 500) || code === 409 || code === 423;
      },
      onProgress: (sent, total) => setPhase({ kind: "uploading", pct: total ? (sent / total) * 100 : 0, paused: false }),
      onError: (err) => {
        console.error("[upload]", err);
        setPhase({ kind: "error", message: "The upload stopped. Check your connection and press Resume.", canRetry: true });
      },
      onSuccess: () => {
        uploadRef.current = null;
        setPhase({ kind: "idle" });
        setLive({ status: "processing", progress: 0 });
        startTransition(async () => {
          await finishUpload(lessonId, ticket.videoId);
          router.refresh();
        });
      },
    });
    uploadRef.current = up;
    // Same file + same video → continue a previous partial upload instead of starting over
    const previous = await up.findPreviousUploads();
    if (previous[0]) up.resumeFromPreviousUpload(previous[0]);
    up.start();
  }

  function pause() {
    void uploadRef.current?.abort();
    setPhase((p) => (p.kind === "uploading" ? { ...p, paused: true } : p));
  }

  function resume() {
    const up = uploadRef.current;
    if (!up) return;
    setPhase((p) => ({ kind: "uploading", pct: p.kind === "uploading" ? p.pct : 0, paused: false }));
    up.start();
  }

  function onRemove() {
    if (!window.confirm("Remove this lesson's video? It will be deleted from Bunny.")) return;
    startTransition(async () => {
      await removeVideo(lessonId);
      setLive({ status: "none", progress: 0 });
    });
  }

  const busy = phase.kind === "uploading";

  return (
    <div className="space-y-5">
      {!enabled && (
        <Notice tone="info">
          Video uploads are switched off until Bunny Stream is connected. Add the <code className="font-mono">BUNNY_STREAM_*</code> keys to{" "}
          <code className="font-mono">.env.local</code> and restart the dev server.
        </Notice>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <StatusBadge status={live.status} />
        {live.status === "ready" && <span className="text-sm text-muted">Length {formatDuration(durationSec)}</span>}
      </div>

      {live.status === "ready" && thumbnailUrl && (
        // Thumbnail from Bunny's CDN (plain img: external host, small admin-only image)
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnailUrl} alt="" className="aspect-video w-full max-w-md rounded-xl border border-line object-cover" />
      )}

      {encoding && (
        <Progress label={`Bunny is encoding the video… ${live.progress}%`} pct={live.progress} hint="This usually takes a few minutes. You can leave this page." />
      )}

      {live.status === "failed" && phase.kind !== "uploading" && (
        <Notice>Bunny couldn&apos;t process this video. Try uploading it again, or export it as an MP4 (H.264) first.</Notice>
      )}

      {phase.kind === "uploading" && (
        <Progress
          label={phase.paused ? `Paused at ${Math.floor(phase.pct)}%` : `Uploading… ${Math.floor(phase.pct)}%`}
          pct={phase.pct}
          hint="Keep this tab open until the upload finishes."
        />
      )}

      {phase.kind === "error" && <Notice>{phase.message}</Notice>}

      <div className="flex flex-wrap gap-3">
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
        {phase.kind === "uploading" && !phase.paused && (
          <Button variant="ghost" onClick={pause}>
            Pause
          </Button>
        )}
        {((phase.kind === "uploading" && phase.paused) || (phase.kind === "error" && phase.canRetry)) && (
          <Button onClick={resume}>Resume upload</Button>
        )}
        {!busy && (
          <Button disabled={!enabled} onClick={() => inputRef.current?.click()}>
            {live.status === "none" ? "Upload video" : "Upload a new video"}
          </Button>
        )}
        {!busy && live.status !== "none" && (
          <Button variant="danger" disabled={!enabled} onClick={onRemove}>
            Remove video
          </Button>
        )}
      </div>
    </div>
  );
}

function Progress({ label, pct, hint }: { label: string; pct: number; hint?: string }) {
  const value = Math.max(0, Math.min(100, pct));
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span role="status">{label}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${value}%` }} />
      </div>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: VideoStatus }) {
  const tone = {
    none: "border-line text-muted",
    uploading: "border-accent/40 text-accent-soft",
    processing: "border-accent/40 text-accent-soft",
    ready: "border-up/40 text-up",
    failed: "border-down/40 text-[#ff8a9c]",
  }[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.15em] ${tone}`}>
      {videoStatusLabels[status]}
    </span>
  );
}
