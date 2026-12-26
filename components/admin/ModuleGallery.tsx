"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { placeModule } from "@/app/(admin)/admin/content/actions";
import type { ModuleCard } from "@/lib/admin";
import { saveNow, useNewest } from "@/lib/autosave";
import { placeAt } from "@/lib/content-order";
import { watchTime } from "@/lib/course-meta";
import { numbers } from "@/lib/lesson-state";
import { Icon } from "@/components/kit/icons";
import { card } from "@/components/kit/styles";
import { Notice, Status, StatusMark } from "@/components/kit/ui";
import { Picture } from "@/components/learn/Art";
import { usePicture } from "./editor/Banner";
import { editorPath, titleOf } from "./editor/context";
import { FileButton, useDrop, useNoStrayDrops } from "./files";
import { useNeeds } from "./needs";
import { NewModuleCard } from "./NewModule";
import { subModules, whoCanWatch } from "./plans";
import { useReorder } from "./useReorder";

/** Every module as the card students see. Click one to edit it, drag the dots to change the order. */
export default function ModuleGallery({ modules }: { modules: ModuleCard[] }) {
  const [order, show] = useOptimistic(modules);
  const [, start] = useTransition();
  const [problem, setProblem] = useState("");
  const { list, shown, dragging, grip, overlay } = useReorder(
    order,
    (m, index) =>
      start(async () => {
        show(placeAt(order, m, index));
        const result = await saveNow(() => placeModule(m.id, index));
        setProblem(result.error ?? "");
      }),
    { word: "module", grid: true },
  );
  const number = numbers(shown);
  useNoStrayDrops();

  return (
    <>
      {overlay}
      {problem && (
        <div className="mb-5">
          <Notice tone="error">{problem}</Notice>
        </div>
      )}
      <ol ref={list} className={`grid gap-5 [overflow-anchor:none] sm:grid-cols-2 xl:grid-cols-3 ${dragging ? "cursor-grabbing select-none" : ""}`}>
        {shown.map((m, i) => (
          <Module key={m.id} module={m} number={number[i]!} dragged={m.id === dragging} grip={grip(m, "size-9 border border-line-strong bg-surface text-fg/60 hover:border-fg/40 hover:text-fg")} />
        ))}
        <li>
          <NewModuleCard />
        </li>
      </ol>
    </>
  );
}

function Module({ module: m, number, dragged, grip }: { module: ModuleCard; /** As students know it, null while they can't see it */ number: number | null; dragged: boolean; grip: React.ReactNode }) {
  const title = useNewest(titleOf(m.id), m.title);
  const picture = usePicture("module", m.id, m.picture);
  const alerts = useNeeds(m.needy, m.published);
  const { over, drop } = useDrop("picture", ([file]) => picture.set(file!), picture.say);
  return (
    <li data-item={m.id} {...drop} className={`${card} group relative flex flex-col overflow-hidden transition-colors hover:border-fg/40 ${dragged ? "opacity-50" : ""} ${over ? "border-fg" : ""}`}>
      <div className="relative aspect-video overflow-hidden border-b border-line">
        <Picture src={picture.shown ?? m.fallback} seed={m.slug} number={number === null ? null : String(number).padStart(2, "0")} />
        {over && <span className="absolute inset-0 grid place-items-center bg-black/70 text-[15px] font-semibold text-white">Drop it to use this picture</span>}
        {picture.message && (
          <p role="alert" className="absolute left-3 right-14 top-3 z-10 rounded-lg border border-line-strong bg-surface px-3 py-2 text-[13px] leading-snug">
            {picture.message}
          </p>
        )}
        {/* Above the link that covers the card */}
        <span className="absolute right-3 top-3 z-10">{grip}</span>
        <span className="absolute bottom-3 left-3 z-10">
          <FileButton
            kind="picture"
            size="sm"
            pending={picture.busy}
            onFiles={([file]) => picture.set(file!)}
            aria-label={`${picture.shown ? "Change" : "Add"} the picture of ${title || "this module"}`}
            className={picture.shown && !picture.busy ? "transition-opacity focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0" : ""}
          >
            {!picture.busy && <Icon name="image" />} {picture.busy ? "Saving" : picture.shown ? "Change picture" : "Add picture"}
          </FileButton>
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center justify-between gap-3 text-[13px] text-muted">
          {number ? `Module ${number}` : "Students can't see it"}
          <Status state={m.published ? "on" : "off"}>{m.published ? "Live" : "Hidden"}</Status>
        </p>
        <h2 className="v2-display mt-2 text-[18px] font-semibold leading-snug">
          {/* The link covers the whole card */}
          <Link href={editorPath(m.id)} className="underline-offset-4 after:absolute after:inset-0 after:rounded-xl group-hover:underline">
            {title || <span className="text-muted">Untitled module</span>}
          </Link>
        </h2>
        <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-muted">{m.description || "No description yet."}</p>
        <p className="mt-auto pt-4 text-[13px] text-muted">
          {[
            m.lessons === 0 ? "No sub modules yet" : m.shown < m.lessons ? `Students see ${m.shown} of ${subModules(m.lessons)}` : subModules(m.lessons),
            m.durationSec ? watchTime(m.durationSec) : null,
            whoCanWatch(m.minTier),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {alerts.map((a) => (
          <p key={a.need} className="mt-2 flex text-[13px] font-medium leading-snug">
            {/* Straight to the one it's about. Several to publish are listed on the module's page. */}
            <Link href={a.need === "ready" ? editorPath(m.id) : editorPath(m.id, a.first.id)} className="relative z-10 flex items-start gap-1.5 rounded underline-offset-4 hover:underline">
              <span className="mt-0.5">
                <StatusMark state="alert" />
              </span>
              {a.text}
            </Link>
          </p>
        ))}
      </div>
    </li>
  );
}
