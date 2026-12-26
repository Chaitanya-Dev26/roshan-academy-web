import type { Access } from "./access-rules";
import { dateFmt, tierLabels } from "./course-meta";

/** "Pro plan" and "Renews on 16 Jan 2027." */
export function planSummary(access: Access) {
  if (!access.tier) return { title: "No active plan", detail: "You can watch the free previews." };
  const title = `${tierLabels[access.tier]} plan`;
  if (!access.until) return { title, detail: access.provider === "manual" ? "Free access, with no end date." : "Active." };
  const date = dateFmt.format(access.until);
  return { title, detail: access.endsAtPeriodEnd || access.provider === "manual" ? `${access.provider === "manual" ? "Free access" : "Access"} until ${date}.` : `Renews on ${date}.` };
}
