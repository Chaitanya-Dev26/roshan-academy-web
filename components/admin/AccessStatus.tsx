import type { Access } from "@/lib/access-rules";
import { dateFmt, tierLabels } from "@/lib/course-meta";
import { endsSoon } from "@/lib/subscribers";
import { Status } from "@/components/kit/ui";

/** A student's plan in a list: mark, plan name, and what the admin should know about it */
export function AccessStatus({ access, now }: { access: Access | null; now: Date }) {
  if (!access?.tier) return <Status state="off">No plan</Status>;
  const soon = endsSoon(access, now);
  const detail = soon ? `Ends ${dateFmt.format(access.until!)}` : access.provider === "manual" ? "Free access" : access.endsAtPeriodEnd ? `Until ${dateFmt.format(access.until!)}` : null;
  return (
    <span className="min-w-0">
      <Status state={soon ? "alert" : access.provider === "manual" ? "half" : "on"}>{tierLabels[access.tier]}</Status>
      {detail && <span className="block text-[13px] text-muted">{detail}</span>}
    </span>
  );
}
