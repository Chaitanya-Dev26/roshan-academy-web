import type { Access } from "@/lib/access-rules";
import { tierLabels } from "@/lib/course-meta";
import { StatusDot } from "./AdminUI";

/** "● Pro" in green when the student has access, "● No plan" otherwise */
export function AccessBadge({ access }: { access: Access }) {
  return (
    <StatusDot tone={access.tier ? "up" : "muted"}>
      {access.tier ? `${tierLabels[access.tier]}${access.provider === "manual" ? " · given" : ""}` : "No plan"}
    </StatusDot>
  );
}
