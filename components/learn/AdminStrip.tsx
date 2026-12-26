import Link from "next/link";
import type { CourseLesson, CourseModule } from "@/lib/course";
import { tierLabels, tiers } from "@/lib/course-meta";
import { Icon } from "@/components/kit/icons";
import { button } from "@/components/kit/styles";

/** On top of the student's pages when an admin looks at them: what this is, and the way to edit it. Students never get it. */
export default function AdminStrip({ children, edit }: { children: React.ReactNode; edit: { href: string; label: string } }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line bg-surface-2 px-4 py-2 sm:px-6 lg:px-8">
      <p className="flex min-w-0 items-start gap-2.5 text-[13px] leading-snug">
        <Icon name="view" className="mt-px text-fg/60" />
        <span>{children}</span>
      </p>
      <Link href={edit.href} className={button("secondary", "sm")}>
        <Icon name="edit" /> {edit.label}
      </Link>
    </div>
  );
}

/** What the strip says on a module's page, or on one of its lessons */
export function asStudentsSee(m: CourseModule, l?: CourseLesson) {
  if (!m.published) return "Students can't see this module yet. This is how it will look.";
  if (l && !l.published) return "Students can't see this one yet. This is how it will look.";
  const who = l?.isFreePreview ? "every student" : m.minTier === tiers[0] ? "students with a plan" : `students with the ${tierLabels[m.minTier]} plan`;
  const hidden = l ? 0 : (m.hidden ?? 0);
  return `This is how ${who} see${l?.isFreePreview ? "s" : ""} it.${hidden ? ` ${hidden === 1 ? "1 hidden sub module isn't" : `${hidden} hidden sub modules aren't`} shown.` : ""}`;
}
