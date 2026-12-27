"use client";

import { useSyncExternalStore } from "react";
import type { Upload } from "tus-js-client";
import { cancelUpload, checkVideos, finishUpload, startUpload } from "@/app/(admin)/admin/content/actions";
import { saveNow } from "@/lib/autosave";
import { messageOf, report } from "@/lib/report";

/**
 * Video uploads, straight from the browser to Bunny Stream with TUS (resumable), using a short-lived signature
 * from our server. The list lives here, outside React, so uploads keep going while the admin moves between pages.
 * It only ends when the tab is closed or reloaded (the browser warns first). Choosing the same file again after
 * that continues where it stopped. In the code a sub module is called a lesson, as on the student's side.
 */

export type UploadPhase = "waiting" | "uploading" | "paused" | "processing" | "ready" | "failed" | "stopped";
export type UploadItem = {
  lessonId: string;
  moduleId: string;
  title: string;
  /** The sub module has a finished video, which stays until this one is ready */
  replaces: boolean;
  size: number;
  phase: UploadPhase;
  /** 0 to 100, of the upload while uploading and of the encoding while processing */
  pct: number;
  /** Seconds left, once the speed is known */
  left: number | null;
  error?: string;
};
export type NewUpload = { lessonId: string; moduleId: string; title: string; replaces?: boolean; file: File };

const AT_ONCE = 2;
const POLL_MS = 6000;

let items: UploadItem[] = [];
const files = new Map<string, File>();
const running = new Map<string, Upload>();
/** Lessons whose video is being encoded: ours, plus any the open page asked about */
const watching = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

const listeners = new Set<() => void>();
const EMPTY: UploadItem[] = [];
function set(next: UploadItem[]) {
  items = next;
  guardTab();
  listeners.forEach((l) => l());
}
const patch = (lessonId: string, p: Partial<UploadItem>) => set(items.map((i) => (i.lessonId === lessonId ? { ...i, ...p } : i)));
const find = (lessonId: string) => items.find((i) => i.lessonId === lessonId);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useUploads = () => useSyncExternalStore(subscribe, () => items, () => EMPTY);
export const useUpload = (lessonId: string) => useUploads().find((i) => i.lessonId === lessonId);

/** What the open page shows itself: a whole module with its list, or only one sub module where there's no room for the list */
export type OnPage = { moduleId: string; lessonId: string | null } | null;
let onPage: OnPage = null;
export function showUploadsOnPage(what: OnPage) {
  onPage = what;
  listeners.forEach((l) => l());
}
const useOnPage = () => useSyncExternalStore(subscribe, () => onPage, () => null);

/** The uploads that nothing on the page shows, for the tray */
export function useOtherUploads() {
  const here = useOnPage();
  return useUploads().filter((i) => i.moduleId !== here?.moduleId || (here.lessonId !== null && i.lessonId !== here.lessonId));
}

export const isSending = (i: UploadItem) => i.phase === "waiting" || i.phase === "uploading" || i.phase === "paused";

/** Ask before the tab closes while something is still being sent */
let guarded = false;
const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
function guardTab() {
  const need = items.some(isSending);
  if (need === guarded) return;
  guarded = need;
  if (need) window.addEventListener("beforeunload", onLeave);
  else window.removeEventListener("beforeunload", onLeave);
}

export function addUploads(list: NewUpload[]) {
  for (const u of list) {
    void running.get(u.lessonId)?.abort();
    running.delete(u.lessonId);
    files.set(u.lessonId, u.file);
  }
  const ids = new Set(list.map((u) => u.lessonId));
  set([...items.filter((i) => !ids.has(i.lessonId)), ...list.map((u): UploadItem => ({ lessonId: u.lessonId, moduleId: u.moduleId, title: u.title, replaces: Boolean(u.replaces), size: u.file.size, phase: "waiting", pct: 0, left: null }))]);
  pump();
}

/** Start waiting uploads until enough are running */
function pump() {
  for (const i of items) {
    if (items.filter((x) => x.phase === "uploading").length >= AT_ONCE) return;
    if (i.phase === "waiting") void send(i.lessonId);
  }
}

async function send(lessonId: string) {
  const file = files.get(lessonId);
  if (!file) return;
  patch(lessonId, { phase: "uploading", error: undefined });

  const stop = (error: string) => {
    running.delete(lessonId);
    patch(lessonId, { phase: "stopped", error, left: null });
    pump();
  };

  try {
    const res = await startUpload(lessonId);
    // Cancelled while the server was answering: it knows of an upload again that nobody will finish
    if (!find(lessonId)) return void cancelUpload(lessonId).catch(() => undefined);
    // Another file was chosen meanwhile, and that one is on its way itself
    if (files.get(lessonId) !== file) return;
    if (!res.ok) return stop(res.error);
    const { ticket, title } = res;
    const tus = await import("tus-js-client");

    let from: { at: number; sent: number } | null = null;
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
      // Part-finished uploads are remembered per video and file, so one can never continue into another video
      fingerprint: async () => ["rta", ticket.videoId, file.name, file.size, file.lastModified].join("-"),
      removeFingerprintOnSuccess: true,
      // Don't retry auth / validation errors (except 409 conflict and 423 locked, per Bunny)
      onShouldRetry: (err) => {
        const code = err.originalResponse?.getStatus() ?? 0;
        return !(code >= 400 && code < 500) || code === 409 || code === 423;
      },
      onProgress: (sent, total) => {
        from ??= { at: Date.now(), sent };
        const secs = (Date.now() - from.at) / 1000;
        const speed = secs > 3 ? (sent - from.sent) / secs : 0;
        patch(lessonId, { pct: total ? (sent / total) * 100 : 0, left: speed > 0 ? (total - sent) / speed : null });
      },
      onError: (err) => {
        console.error("[upload]", err);
        report({ what: "upload", lessonId, message: messageOf(err) });
        stop("The upload stopped. Check your connection, then try again.");
      },
      onSuccess: () => {
        running.delete(lessonId);
        files.delete(lessonId);
        patch(lessonId, { phase: "processing", pct: 0, left: null });
        finishUpload(lessonId, ticket.videoId)
          .catch(() => undefined) // The status check below catches up
          .finally(() => watchVideos([lessonId]));
        pump();
      },
    });
    running.set(lessonId, up);
    const previous = await up.findPreviousUploads();
    if (previous[0]) up.resumeFromPreviousUpload(previous[0]);
    // Paused, removed or given another file meanwhile
    if (files.get(lessonId) === file && find(lessonId)?.phase === "uploading") up.start();
  } catch (e) {
    console.error("[upload]", e);
    stop("The upload couldn't start. Check your connection, then try again.");
  }
}

export function pauseUpload(lessonId: string) {
  void running.get(lessonId)?.abort();
  patch(lessonId, { phase: "paused", left: null });
  pump();
}

/** Continue after a pause or a problem */
export function resumeUpload(lessonId: string) {
  running.delete(lessonId);
  patch(lessonId, { phase: "waiting", error: undefined });
  pump();
}

/** Stop sending, or take a finished one off the list. What the server has stays as it is. */
export function removeUpload(lessonId: string) {
  void running.get(lessonId)?.abort();
  running.delete(lessonId);
  files.delete(lessonId);
  set(items.filter((i) => i.lessonId !== lessonId));
  pump();
}

/** Give up on an upload: what was sent is deleted, and a video that was to be replaced stays */
export function giveUpUpload(lessonId: string) {
  removeUpload(lessonId);
  return saveNow(() => cancelUpload(lessonId));
}

/** Its sub module went to another module */
export const moveUpload = (lessonId: string, moduleId: string) => find(lessonId) && patch(lessonId, { moduleId });

export const clearFinished = () => set(items.filter((i) => i.phase !== "ready" && i.phase !== "failed"));

/** Keep asking how far these lessons' videos are, until each is ready or failed. The server refreshes the page. */
export function watchVideos(lessonIds: string[]) {
  lessonIds.forEach((v) => watching.add(v));
  if (watching.size && !timer) timer = setTimeout(poll, 1500);
}

async function poll() {
  const ids = [...watching];
  const states = await checkVideos(ids).catch(() => null);
  if (states) {
    for (const id of ids) {
      const s = states.find((x) => x.lessonId === id);
      const item = find(id);
      if (item && !isSending(item) && item.phase !== "stopped") {
        // The sub module or its video was deleted, here or in another tab
        if (!s || s.status === "none") removeUpload(id);
        else if (s.status === "ready" || s.status === "failed") patch(id, { phase: s.status, pct: 100 });
        else if (s.status === "processing") patch(id, { phase: "processing", pct: s.progress });
      }
      // One we just sent can still count as uploading for a moment
      if (s?.status !== "processing" && !(s?.status === "uploading" && item?.phase === "processing")) watching.delete(id);
    }
  }
  timer = watching.size ? setTimeout(poll, POLL_MS) : null;
}

/** What's happening to an upload, in a few words */
export function uploadLine(i: UploadItem) {
  switch (i.phase) {
    case "waiting":
      return "Waiting to upload";
    case "uploading":
      return `Uploading ${Math.floor(i.pct)}%`;
    case "paused":
      return `Paused at ${Math.floor(i.pct)}%`;
    case "processing":
      return i.pct > 0 ? `Preparing the video ${Math.floor(i.pct)}%` : "Preparing the video";
    case "ready":
      return "Ready";
    case "failed":
      return "The video couldn't be prepared";
    case "stopped":
      return "The upload stopped";
  }
}

/** "2 min left", "40 sec left" */
export function timeLeft(sec: number | null) {
  if (sec === null || !Number.isFinite(sec)) return "";
  if (sec < 60) return `${Math.max(5, Math.ceil(sec / 5) * 5)} sec left`;
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m} min left`;
}
