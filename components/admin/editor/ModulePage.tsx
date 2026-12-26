"use client";

import { useState } from "react";
import { deleteModule, saveModule } from "@/app/(admin)/admin/content/actions";
import type { EditorModule } from "@/lib/admin";
import { tierLabels, tiers, watchTime, type Tier } from "@/lib/course-meta";
import { thenLeave } from "@/lib/reach";
import { removeUpload } from "@/lib/uploads";
import { planOptions, subModules } from "@/components/admin/plans";
import { Icon } from "@/components/kit/icons";
import { ConfirmModal } from "@/components/kit/Modal";
import { button, card } from "@/components/kit/styles";
import { sectionTitle } from "@/components/learn/Band";
import Banner from "./Banner";
import { useEditor } from "./context";
import { afterPress, GrowingText, Points, useModuleText, type Text } from "./fields";
import MoreOptions, { DeleteOption, PageAddress } from "./MoreOptions";

/** The module's own page: what students read when they open it */

export function ModuleBanner({ module: m }: { module: EditorModule }) {
  const title = useModuleText(m, "title");
  const description = useModuleText(m, "description");
  // Once it's live, this line says what students read there
  const counted = m.published ? m.lessons.filter((l) => l.published) : m.lessons;
  const length = counted.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  return (
    <Banner
      kind="module"
      id={m.id}
      picture={m.picture}
      title={title}
      description={description}
      above={`Module ${m.number} of ${m.total}`}
      live={m.published}
      hints={{
        title: "Module title",
        description: "What is this module about? One or two sentences.",
        add: "Add background picture",
        picture: "Choose a wide JPG or PNG without text. Students see it in black and white: on the module's card, and darker behind the title.",
        removed: "Behind the title it's plain black then, and the module's card shows the picture of its first sub module.",
      }}
    >
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 text-[14px] text-white/85">
        <WhoCanWatch module={m} />
        <p>{[counted.length ? subModules(counted.length) : "No sub modules yet", length ? `${watchTime(length)} of video` : null].filter(Boolean).join(" · ")}</p>
      </div>
    </Banner>
  );
}

function WhoCanWatch({ module: m }: { module: EditorModule }) {
  const { change } = useEditor();
  const [asking, setAsking] = useState<Tier | null>(null);
  const set = (minTier: Tier) =>
    change(
      (x) => ({ ...x, minTier }),
      () => saveModule(m.id, { minTier }),
    );
  return (
    <>
      <label className="flex items-center gap-2.5">
        Who can watch
        <span className="relative">
          <select
            value={m.minTier}
            onChange={(e) => {
              const tier = e.target.value as Tier;
              // Some students would lose it
              if (m.published && tiers.indexOf(tier) > tiers.indexOf(m.minTier)) setAsking(tier);
              else set(tier);
            }}
            className="h-9 cursor-pointer appearance-none rounded-lg border border-white/30 bg-[#1c1c1c]/80 pl-3 pr-9 text-[14px] font-medium text-white outline-none transition-colors hover:border-white/55 focus:border-white"
          >
            {planOptions.map((o) => (
              <option key={o.value} value={o.value} className="bg-white text-fg">
                {o.label}
              </option>
            ))}
          </select>
          <Icon name="down" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-white/85" />
        </span>
      </label>
      <ConfirmModal
        open={asking !== null}
        onClose={() => setAsking(null)}
        confirm={{
          title: asking ? `Only for the ${tierLabels[asking]} plan${asking === tiers.at(-1) ? "" : " and higher"}?` : "",
          body: "Students on a lower plan can't open these videos any more. Free previews stay open to everyone.",
          label: "Change it",
          cancel: "Keep it as it is",
        }}
        onConfirm={() => {
          if (asking) set(asking);
          setAsking(null);
        }}
      />
    </>
  );
}

type Part = "outcomes" | "about" | "requirements" | "audience";
const bullet = <span className="size-1.5 rounded-full bg-fg/45" aria-hidden />;
const parts: { name: Part; title: string; hint: string; mark?: React.ReactNode }[] = [
  { name: "outcomes", title: "What you'll learn", hint: "e.g. Read a candlestick", mark: <Icon name="check" stroke={1.8} /> },
  { name: "about", title: "About this module", hint: "Tell students more: what happens in the videos, and why it matters." },
  { name: "requirements", title: "Before you start", hint: "e.g. No trading experience needed", mark: bullet },
  { name: "audience", title: "Who it's for", hint: "e.g. Complete beginners", mark: bullet },
];

/** One function for every render, so it runs when a section appears and not again */
const startTyping = (section: HTMLElement | null) => section?.querySelector("textarea")?.focus();

/** The longer texts. All optional: an empty one is a button until it's wanted, and students never see it. */
export function ModuleSections({ module: m }: { module: EditorModule }) {
  const [opened, setOpened] = useState<Part | null>(null);
  const texts: Record<Part, Text> = { outcomes: useModuleText(m, "outcomes"), about: useModuleText(m, "about"), requirements: useModuleText(m, "requirements"), audience: useModuleText(m, "audience") };
  const isShown = (p: Part) => Boolean(texts[p].value.trim()) || opened === p;
  const empty = parts.filter((p) => !isShown(p.name));
  const n = m.lessons.length;

  return (
    <>
      {parts
        .filter((p) => isShown(p.name))
        .map(({ name, title, hint, mark }) => {
          const text = texts[name];
          const close = () => setOpened((o) => (o === name ? null : o));
          return (
            // A section that was just added starts with the cursor in it
            <section key={name} aria-labelledby={`${name}-h`} ref={opened === name && !text.value ? startTyping : undefined} className={`${card} p-5 sm:p-6`}>
              <h2 id={`${name}-h`} className={`${sectionTitle} mb-4`}>
                {title}
              </h2>
              {mark ? (
                <Points label={title} placeholder={hint} mark={mark} text={text} onEmpty={close} />
              ) : (
                <GrowingText
                  aria-labelledby={`${name}-h`}
                  maxLength={6000}
                  value={text.value}
                  placeholder={hint}
                  onChange={(e) => text.type(e.target.value)}
                  onBlur={(e) => {
                    const box = e.currentTarget;
                    text.leave();
                    afterPress(() => document.activeElement !== box && !box.value.trim() && close());
                  }}
                  className="min-h-[120px] py-2.5 text-[15px] leading-[1.75]"
                />
              )}
            </section>
          );
        })}

      {empty.length > 0 && (
        <section aria-labelledby="extra-h">
          <h2 id="extra-h" className="text-[14px] font-medium">
            Add more to this page <span className="font-normal text-muted">(optional)</span>
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {empty.map((p) => (
              <button key={p.name} type="button" onClick={() => setOpened(p.name)} className={`${button("secondary", "sm")} border-dashed`}>
                <Icon name="plus" /> {p.title}
              </button>
            ))}
          </div>
        </section>
      )}

      <p className="text-[13px] leading-relaxed text-muted">Students also see what every module includes, who their mentor is, and a link to the next module. That part is filled in for you.</p>

      <MoreOptions>
        <PageAddress key={m.slug} slug={m.slug} prefix="/learn/" live={m.published} save={(slug) => saveModule(m.id, { slug })} />
        <DeleteOption
          what="module"
          detail={m.published ? "To keep it but not show it to students, use “Hide module” at the top." : "Students can't see it right now."}
          confirm={{
            title: `Delete “${m.title || "Untitled module"}”?`,
            body: n === 0 ? "It has no sub modules. This can't be undone." : `This also deletes ${n === 1 ? "its sub module" : `all ${n} of its sub modules`}, their videos and every student's progress in them. It can't be undone.`,
            label: "Delete module",
            cancel: "Keep it",
          }}
          action={() => thenLeave(() => deleteModule(m.id), () => m.lessons.forEach((l) => removeUpload(l.id)))}
        />
      </MoreOptions>
    </>
  );
}
