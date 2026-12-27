import Link from "next/link";
import type { ProblemItem } from "@/lib/admin";
import { isProblemKind, needsYou } from "@/lib/problem-texts";
import { markSolved } from "@/app/(admin)/admin/problems/actions";
import { ActionButton } from "@/components/kit/Modal";
import { link } from "@/components/kit/styles";
import { StatusMark } from "@/components/kit/ui";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** What went wrong, for whom, and what to do. The last line of each is for the developer. */
export function ProblemList({ list, now }: { list: ProblemItem[]; now: Date }) {
  return (
    <ul className="divide-y divide-line">
      {list.map((p) => {
        const urgent = !p.solvedAt && isProblemKind(p.kind) && needsYou(p.kind);
        const rows: [string, string | undefined][] = [
          ["What happened", p.words.happened],
          ["The student sees", p.words.sees],
          ["What to do", p.solvedAt ? undefined : p.words.todo],
        ];
        return (
          <li key={p.id} id={p.id} className="scroll-mt-24 px-5 py-4 target:bg-surface-2">
            <div className="flex items-start gap-3">
              <span className="mt-[5px]">
                <StatusMark state={p.solvedAt ? "on" : urgent ? "alert" : "half"} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <h3 className="min-w-0 flex-1 basis-64 text-pretty text-[15px] font-semibold leading-snug">{p.words.title}</h3>
                  {!p.solvedAt && <ActionButton action={markSolved.bind(null, p.id)}>Mark as solved</ActionButton>}
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  {p.userId && (
                    <>
                      <Link href={`/admin/students/${p.userId}`} className={`${link} break-words text-fg`}>
                        {p.name}, {p.email}
                      </Link>{" "}
                      ·{" "}
                    </>
                  )}
                  <time dateTime={p.lastAt.toISOString()}>{when.format(p.lastAt)}</time>
                  {p.times > 1 && ` · ${p.times.toLocaleString("en-IN")} times`}
                  {p.solvedAt && ` · ${p.solvedBy ? "Marked as solved" : "Solved by itself"} ${now.getTime() - p.solvedAt.getTime() < 6e4 ? "just now" : when.format(p.solvedAt)}`}
                </p>
                <dl className="mt-3 space-y-2 text-[14px] leading-relaxed">
                  {rows.map(
                    ([label, text]) =>
                      text && (
                        <div key={label} className="sm:flex sm:gap-4">
                          <dt className="shrink-0 text-[13px] text-muted sm:w-32 sm:leading-[23px]">{label}</dt>
                          <dd className={`min-w-0 text-pretty ${label === "What to do" ? "font-medium" : ""}`}>{text}</dd>
                        </div>
                      ),
                  )}
                  {p.technical && (
                    <div className="sm:flex sm:gap-4">
                      <dt className="shrink-0 text-[13px] text-muted sm:w-32">For the developer</dt>
                      <dd className="min-w-0 break-words font-mono text-[12px] leading-relaxed text-muted">{p.technical}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
