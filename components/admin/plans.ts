import { tierLabels, tiers, type Tier } from "@/lib/course-meta";

/** Who can watch a module, in words. Higher plans include everything in the lower ones. */
export const whoCanWatch = (tier: Tier) => (tier === tiers[0] ? "Every plan" : tier === tiers.at(-1) ? `${tierLabels[tier]} plan only` : `${tierLabels[tier]} plan and higher`);
export const planOptions = tiers.map((t) => ({ value: t, label: whoCanWatch(t) }));

export const subModules = (n: number) => `${n} ${n === 1 ? "sub module" : "sub modules"}`;
