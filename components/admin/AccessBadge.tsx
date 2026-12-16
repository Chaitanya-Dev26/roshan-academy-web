import type { Access } from "@/lib/access-rules";
import { tierLabels } from "@/lib/course-meta";

/** "Pro" in green when the student has access, "No plan" otherwise */
export function AccessBadge({ access }: { access: Access }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.15em] ${
        access.tier ? "border-up/40 text-up" : "border-line text-muted"
      }`}
    >
      {access.tier ? `${tierLabels[access.tier]}${access.provider === "manual" ? " · given" : ""}` : "No plan"}
    </span>
  );
}
