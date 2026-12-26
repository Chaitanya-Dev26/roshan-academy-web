import { slugify } from "./course-meta";

/** Small pure helpers for arranging the course. Shared by the admin page and its server actions. */

/** The list with one item taken out and put back at `index` (counted without that item) */
export function placeAt<T extends { id: string }>(list: T[], item: T, index: number): T[] {
  const rest = list.filter((x) => x.id !== item.id);
  const at = Math.max(0, Math.min(rest.length, index));
  return [...rest.slice(0, at), item, ...rest.slice(at)];
}

/** "price-action", or "price-action-2" when that's taken */
export function uniqueSlug(title: string, taken: Iterable<string>, fallback = "lesson") {
  const used = new Set(taken);
  const base = slugify(title) || fallback;
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const s = `${base.slice(0, 76)}-${n}`;
    if (!used.has(s)) return s;
  }
}

/** Was this address made from this title, rather than typed by hand? "price-action-2" counts for "Price Action", "price-action-2025" doesn't. */
export function madeFrom(slug: string, title: string, fallback = "lesson") {
  const base = slugify(title) || fallback;
  return slug === base || (slug.startsWith(`${base.slice(0, 76)}-`) && /^\d{1,2}$/.test(slug.slice(base.slice(0, 76).length + 1)));
}

/** A lesson title from a file name: "03 - reading_a_candlestick.mp4" → "Reading a candlestick" */
export function titleFromFile(name: string) {
  let t = name.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/_+/g, " ");
  // Dashes stand in for spaces only when the name has no real spaces
  if (!/\s/.test(name.trim())) t = t.replace(/-+/g, " ");
  // Leading numbers used for sorting files: "03 - ", "3. ", "1.2 "
  t = t.replace(/^\s*\d+(\.\d+)*\s*[-–.):]*\s+/, "").replace(/\s+/g, " ").trim();
  if (t.length < 2) t = name.replace(/\.[a-z0-9]{2,5}$/i, "").trim() || "New lesson";
  return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 120);
}

/** File order as people expect it: "2" before "10" */
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" });

/** "842 MB", "1.4 GB" */
export function fileSize(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}
