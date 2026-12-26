"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/kit/controls";
import { isPicture, PICTURE_TYPES } from "@/lib/picture-file";

/** Choosing files with a button, or dropping them on a part of the page */

export type FileKind = "picture" | "video";

const kinds = {
  picture: { accept: PICTURE_TYPES, is: isPicture, wrong: "This file can't be used. Choose a JPG or PNG picture." },
  video: { accept: "video/*,.mkv,.mov,.mp4,.webm,.avi,.m4v", is: (f: File) => f.type.startsWith("video/") || /\.(mkv|mov|mp4|webm|avi|m4v)$/i.test(f.name), wrong: "This file can't be used. Choose a video: MP4, MOV, MKV or WebM." },
};

/** Opens the computer's file window. Returns the opener and the hidden field to put on the page. */
export function useFileWindow(kind: FileKind, onFiles: (files: File[]) => void, multiple = false) {
  const input = useRef<HTMLInputElement>(null);
  const field = (
    <input
      ref={input}
      type="file"
      accept={kinds[kind].accept}
      multiple={multiple}
      hidden
      onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = "";
        if (files.length) onFiles(files);
      }}
    />
  );
  return [() => input.current?.click(), field] as const;
}

export function FileButton({ kind, onFiles, multiple, ...button }: { kind: FileKind; onFiles: (files: File[]) => void; multiple?: boolean } & React.ComponentProps<typeof Button>) {
  const [open, field] = useFileWindow(kind, onFiles, multiple);
  return (
    <>
      {field}
      <Button {...button} onClick={open} />
    </>
  );
}

/** Handlers for the part of the page that takes dropped files. `over` is true while one hangs above it. */
export function useDrop(kind: FileKind, onFiles: (files: File[]) => void, onWrong: (message: string) => void, enabled = true) {
  const [over, setOver] = useState(false);
  const hasFiles = (e: React.DragEvent) => enabled && e.dataTransfer.types.includes("Files");
  return {
    over,
    drop: {
      onDragOver: (e: React.DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(true);
      },
      onDragLeave: (e: React.DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e: React.DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        const files = [...e.dataTransfer.files].filter(kinds[kind].is);
        if (files.length) onFiles(files);
        else onWrong(kinds[kind].wrong);
      },
    },
  };
}

/** A file dropped beside its target would open in the tab and replace the page: ignore it instead */
export function useNoStrayDrops() {
  useEffect(() => {
    const ignore = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
    };
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, []);
}
