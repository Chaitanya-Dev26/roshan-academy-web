"use client";

import Link from "next/link";
import type { Todo } from "@/lib/admin";
import { Icon } from "@/components/kit/icons";
import { Card, Empty, StatusMark } from "@/components/kit/ui";
import { useRunning } from "./needs";

/** "Needs your attention" on the Overview. An upload that this tab is still sending isn't a problem, so it's left out. */
export default function Attention({ todos }: { todos: Todo[] }) {
  const running = useRunning();
  const open = todos.flatMap((t) => {
    if (!t.uploads) return [t];
    const n = t.uploads.filter((id) => !running(id)).length;
    return n === 0 ? [] : [n === t.uploads.length ? t : { ...t, title: n === 1 ? "An upload isn't finished" : `${n} uploads aren't finished` }];
  });
  return (
    <Card id="todo-h" title="Needs your attention" flush>
      {open.length === 0 ? (
        <Empty icon="check" title="All clear">
          Failed payments, unfinished uploads and videos to publish show up here.
        </Empty>
      ) : (
        <ul className="divide-y divide-line">
          {open.map((t) => (
            <li key={t.key}>
              <Link href={t.href} className="group flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2/60">
                <span className="mt-[3px]">
                  <StatusMark state="alert" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium leading-snug">{t.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{t.detail}</span>
                </span>
                <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-fg/70 group-hover:text-fg">
                  {t.action} <Icon name="right" className="size-3" stroke={1.6} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
