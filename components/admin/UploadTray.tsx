"use client";

import { useState } from "react";
import Link from "next/link";
import { clearFinished, isSending, pauseUpload, removeUpload, resumeUpload, timeLeft, useUploads, type UploadItem } from "@/lib/uploads";
import { ConfirmModal } from "@/components/kit/Modal";
import { Icon, type IconName } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";
import { Meter, StatusMark } from "@/components/kit/ui";

function line(i: UploadItem) {
  switch (i.phase) {
    case "waiting":
      return "Waiting";
    case "uploading":
      return [`Uploading ${Math.floor(i.pct)}%`, timeLeft(i.left)].filter(Boolean).join(" · ");
    case "paused":
      return `Paused at ${Math.floor(i.pct)}%`;
    case "processing":
      return i.pct > 0 ? `Preparing the video ${Math.floor(i.pct)}%` : "Preparing the video";
    case "ready":
      return "Ready to publish";
    case "failed":
      return "This video couldn't be prepared. Try exporting it as MP4 and upload it again.";
    case "stopped":
      return i.error ?? "Stopped";
  }
}

/** Uploads in progress, at the bottom right of every admin page */
export default function UploadTray() {
  const items = useUploads();
  const [open, setOpen] = useState(true);
  const [removing, setRemoving] = useState<UploadItem | null>(null);
  if (items.length === 0) return null;

  const sending = items.filter(isSending);
  const stopped = items.filter((i) => i.phase === "stopped" || i.phase === "failed").length;
  const preparing = items.filter((i) => i.phase === "processing").length;
  const title = sending.length
    ? `Uploading ${sending.length} ${sending.length === 1 ? "video" : "videos"}`
    : preparing
      ? `Preparing ${preparing} ${preparing === 1 ? "video" : "videos"}`
      : stopped
        ? `${stopped} ${stopped === 1 ? "upload needs" : "uploads need"} you`
        : "All uploads done";
  // Weighted by file size, so one big file doesn't look nearly finished
  const total = items.reduce((s, i) => s + i.size, 0);
  const sent = items.reduce((s, i) => s + i.size * (isSending(i) || i.phase === "stopped" ? i.pct / 100 : 1), 0);

  return (
    <section
      aria-label="Uploads"
      className="fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-[0_16px_40px_-12px_rgb(0_0_0/0.28)] sm:left-auto sm:w-[380px] lg:bottom-6 lg:right-6"
    >
      <div className="on-dark flex items-center gap-3 bg-fg py-2.5 pl-4 pr-2 text-white">
        <p role="status" className="min-w-0 flex-1 truncate text-[14px] font-medium">
          {title}
        </p>
        {sending.length > 0 && <span className="text-[13px] text-white/75">{Math.floor((sent / Math.max(1, total)) * 100)}%</span>}
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Hide uploads" : "Show uploads"} className="grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/15">
          <Icon name="down" className={`transition-transform ${open ? "" : "rotate-180"}`} stroke={1.6} />
        </button>
        {sending.length === 0 && (
          <button type="button" onClick={() => items.forEach((i) => i.phase !== "processing" && removeUpload(i.lessonId))} aria-label="Close uploads" className="grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/15">
            <Icon name="close" stroke={1.6} />
          </button>
        )}
      </div>

      {open && (
        <ul className="max-h-[min(320px,45svh)] divide-y divide-line overflow-y-auto">
          {items.map((i) => (
            <li key={i.lessonId} className="px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/content/${i.moduleId}/${i.lessonId}`} className="block truncate text-[14px] font-medium hover:underline">
                    {i.title}
                  </Link>
                  <p className={`mt-0.5 flex items-start gap-1.5 text-[13px] ${i.phase === "stopped" || i.phase === "failed" ? "font-medium text-fg" : "text-muted"}`}>
                    {(i.phase === "stopped" || i.phase === "failed") && (
                      <span className="mt-0.5">
                        <StatusMark state="alert" />
                      </span>
                    )}
                    {line(i)}
                  </p>
                </div>
                {i.phase === "uploading" && <RowButton icon="pause" label={`Pause ${i.title}`} onClick={() => pauseUpload(i.lessonId)} />}
                {i.phase === "paused" && <RowButton icon="upload" label={`Continue ${i.title}`} onClick={() => resumeUpload(i.lessonId)} />}
                {i.phase === "stopped" && <RowButton icon="retry" label={`Try ${i.title} again`} onClick={() => resumeUpload(i.lessonId)} />}
                {i.phase === "ready" && <Icon name="check" className="mx-2.5 size-4" stroke={1.9} />}
                {(isSending(i) || i.phase === "stopped") && <RowButton icon="close" label={`Cancel ${i.title}`} onClick={() => setRemoving(i)} />}
              </div>
              {(isSending(i) || i.phase === "processing") && <Meter value={i.pct / 100} label={`${i.title}: ${line(i)}`} className="mt-2.5 h-1" />}
            </li>
          ))}
        </ul>
      )}
      {open && sending.length > 0 && <p className="border-t border-line px-4 py-2.5 text-[13px] text-muted">You can use other pages. Just keep this tab open.</p>}
      {open && sending.length === 0 && items.some((i) => i.phase === "ready") && (
        <div className="border-t border-line p-2">
          <button type="button" onClick={clearFinished} className={`${button("quiet", "sm")} w-full`}>
            Clear finished
          </button>
        </div>
      )}

      <ConfirmModal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        confirm={{ title: "Cancel this upload?", body: `“${removing?.title ?? ""}” stays in your content as a draft without a video.`, label: "Cancel upload", cancel: "Keep uploading" }}
        onConfirm={() => {
          if (removing) removeUpload(removing.lessonId);
          setRemoving(null);
        }}
      />
    </section>
  );
}

function RowButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={button("quiet", "icon")}>
      <Icon name={icon} />
    </button>
  );
}
