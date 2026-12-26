"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { removeLessonPicture, removeModulePicture, setLessonPicture, setModulePicture } from "@/app/(admin)/admin/content/actions";
import { saveNow } from "@/lib/autosave";
import { GOOD_WIDTH, preparePicture } from "@/lib/picture-file";
import { FileButton, useDrop, useFileWindow } from "@/components/admin/files";
import { Button, Spinner } from "@/components/kit/controls";
import { Icon } from "@/components/kit/icons";
import { ConfirmModal } from "@/components/kit/Modal";
import Photo from "@/components/kit/Photo";
import { BandPicture, bandClass } from "@/components/learn/Band";
import { howItSaves } from "./Bar";
import { GrowingText, type Text } from "./fields";

const store = {
  module: { set: setModulePicture, remove: removeModulePicture },
  lesson: { set: setLessonPicture, remove: removeLessonPicture },
};
type Kind = keyof typeof store;

/** A picture that shows as soon as it's chosen, while it's still being made smaller and saved */
export function usePicture(kind: Kind, id: string, saved: string | null) {
  const [shown, show] = useOptimistic(saved);
  const [busy, start] = useTransition();
  /** What went wrong, or what's worth knowing about the picture. Gone at the next try. */
  const [message, say] = useState("");
  return {
    shown,
    busy,
    message,
    say,
    set: (file: File) => {
      // Not inside start(): that would hold it back until everything is saved
      say("");
      start(async () => {
        const here = URL.createObjectURL(file);
        show(here);
        try {
          const { large, small, width } = await preparePicture(file);
          const form = new FormData();
          form.set("large", large, "large.jpg");
          form.set("small", small, "small.jpg");
          const result = await saveNow(() => store[kind].set(id, form));
          if (result.error) say(result.error);
          else if (width < GOOD_WIDTH / 2) say(`This picture is small, so it can look blurry. It's ${width} pixels wide, and ${GOOD_WIDTH} or more look best.`);
        } catch {
          say("This picture can't be read. Choose a JPG or PNG picture.");
        }
        // By then the page shows the saved one
        setTimeout(() => URL.revokeObjectURL(here), 20_000);
      });
    },
    remove: () => {
      say("");
      start(async () => {
        show(null);
        const result = await saveNow(() => store[kind].remove(id));
        if (result.error) say(result.error);
      });
    },
  };
}

type Hints = {
  title: string;
  description: string;
  /** On the button for the first picture */
  add: string;
  /** What to choose, and where students see it */
  picture: string;
  /** What students see once it's removed */
  removed: string;
};

/** The top of a module or sub module as students see it: background picture, title and description, all edited in place */
export default function Banner({
  kind,
  id,
  picture: saved,
  still = null,
  title,
  description,
  above,
  live,
  hints,
  children,
}: {
  kind: Kind;
  id: string;
  picture: string | null;
  /** A frame from the video, which students see until there's a picture */
  still?: string | null;
  title: Text;
  description: Text;
  /** Line above the title */
  above: string;
  /** Can students see it now? */
  live: boolean;
  hints: Hints;
  children: React.ReactNode;
}) {
  const picture = usePicture(kind, id, saved);
  const { over, drop } = useDrop("picture", ([file]) => picture.set(file!), picture.say);
  const titleBox = useRef<HTMLTextAreaElement>(null);
  const descriptionBox = useRef<HTMLTextAreaElement>(null);

  // A new one starts with its title
  const [isNew] = useState(!title.value);
  useEffect(() => {
    if (isNew) titleBox.current?.focus({ preventScroll: true });
  }, [isNew]);

  return (
    <header className={bandClass} {...drop}>
      <BandPicture src={picture.shown ?? still} />
      <div className="relative col-start-2 min-w-0 pb-7 pt-5 xl:min-h-[290px] xl:pb-9 xl:pt-9">
        <p className="text-[14px] leading-relaxed text-white/85">
          {above}
          {/* Wide screens have this on the bar */}
          <span className="xl:hidden"> · {howItSaves(live)}</span>
        </p>
        <div className="mt-3 grid gap-5 sm:grid-cols-[232px_minmax(0,1fr)] sm:gap-6">
          <div className="min-w-0 sm:col-start-2 sm:row-start-1">
            <div className="space-y-2">
              <GrowingText
                ref={titleBox}
                tone="dark"
                aria-label="Title"
                maxLength={120}
                value={title.value}
                placeholder={hints.title}
                onChange={(e) => title.type(e.target.value.replace(/\s*\n\s*/g, " "))}
                onBlur={title.leave}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  descriptionBox.current?.focus();
                }}
                className={`v2-display py-1.5 font-semibold leading-[1.15] ${kind === "module" ? "text-[26px] sm:text-[30px]" : "text-[22px] sm:text-[25px]"}`}
              />
              <GrowingText
                ref={descriptionBox}
                tone="dark"
                aria-label="Description"
                maxLength={2000}
                value={description.value}
                placeholder={hints.description}
                onChange={(e) => description.type(e.target.value)}
                onBlur={description.leave}
                className="min-h-[72px] py-2 text-[16px] leading-relaxed"
              />
            </div>
            {children}
          </div>
          <PictureBox picture={picture} still={still} hints={hints} />
        </div>
      </div>
      {over && <span className="on-dark pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border-2 border-dashed border-white bg-black/70 text-[17px] font-semibold">Drop it to use this picture</span>}
    </header>
  );
}

/** The picture by itself, beside the title: it shows what's set, and it's where one is added, changed or removed */
function PictureBox({ picture, still, hints }: { picture: ReturnType<typeof usePicture>; still: string | null; hints: Hints }) {
  const { shown, busy, message } = picture;
  const [removing, setRemoving] = useState(false);
  const choose = ([file]: File[]) => picture.set(file!);
  const [open, field] = useFileWindow("picture", choose);
  const seen = shown ?? still;
  const frame = "relative aspect-video w-full overflow-hidden rounded-lg";
  return (
    <div className="min-w-0 sm:col-start-1 sm:row-start-1">
      {seen ? (
        <>
          <div className={`${frame} border border-white/30 bg-[#161616]`}>
            <Photo key={seen} src={seen} lazy={false} />
            {busy && (
              <span role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-[14px] font-medium">
                <Spinner /> Saving picture
              </span>
            )}
          </div>
          <div className="mt-2.5 flex gap-2">
            <FileButton kind="picture" size="sm" variant={shown ? "outline" : "inverse"} disabled={busy} onFiles={choose}>
              <Icon name="image" /> {shown ? "Change picture" : hints.add}
            </FileButton>
            {shown && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setRemoving(true)}>
                Remove
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          {field}
          <button type="button" onClick={open} disabled={busy} className={`${frame} flex flex-col items-center justify-center gap-2.5 border border-dashed border-white/60 bg-[#1c1c1c]/80 text-[14px] font-medium transition-colors hover:border-white hover:bg-[#2a2a2a]`}>
            {busy ? <Spinner className="size-5" /> : <Icon name="image" className="size-6" stroke={1.2} />}
            {hints.add}
          </button>
        </>
      )}
      {message ? (
        <p role="alert" className="mt-2.5 rounded-lg bg-white px-3 py-2 text-[13px] leading-relaxed text-fg">
          {message}
        </p>
      ) : (
        !shown && <p className="mt-2.5 text-[13px] leading-relaxed text-white/80">{still ? "Students see this frame from the video. You can use your own picture instead: a wide JPG or PNG without text." : hints.picture}</p>
      )}
      <ConfirmModal
        open={removing}
        onClose={() => setRemoving(false)}
        confirm={{ title: "Remove this picture?", body: hints.removed, label: "Remove picture", cancel: "Keep it" }}
        onConfirm={() => {
          setRemoving(false);
          picture.remove();
        }}
      />
    </div>
  );
}
