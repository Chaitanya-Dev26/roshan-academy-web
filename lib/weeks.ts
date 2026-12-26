/** Weeks and days in India time, Monday first. Pure, so it can be unit-tested and used anywhere. */

const TZ = "Asia/Kolkata";
const key = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-26": the date in India at this moment */
export const dayKey = (d: Date) => key.format(d);
export const shiftDay = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
/** 0 = Monday … 6 = Sunday */
export const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
const label = (day: string) => dayMonth.format(new Date(`${day}T00:00:00Z`));

export type Week = { start: string; end: string; label: string; range: string; current: boolean };

/** The last `count` weeks, oldest first; the last one is this week */
export function lastWeeks(now: Date, count: number): Week[] {
  const today = dayKey(now);
  const monday = shiftDay(today, -weekday(today));
  return Array.from({ length: count }, (_, i) => {
    const start = shiftDay(monday, -7 * (count - 1 - i));
    const last = shiftDay(start, 6);
    return { start, end: shiftDay(start, 7), label: label(start), range: `${label(start)} – ${label(last)}`, current: i === count - 1 };
  });
}

/** Adds up daily totals into weeks */
export function perWeek(weeks: Week[], days: { day: string; value: number }[]) {
  return weeks.map((w) => ({
    label: w.label,
    range: w.range,
    current: w.current,
    value: days.reduce((sum, d) => (d.day >= w.start && d.day < w.end ? sum + d.value : sum), 0),
  }));
}

/** "just now", "3 hours ago", "yesterday", "5 days ago", then a date */
export function timeAgo(at: Date, now: Date) {
  const min = Math.floor((now.getTime() - at.getTime()) / 6e4);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const days = Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(at))) / 864e5);
  if (days === 0) {
    const h = Math.floor(min / 60);
    return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  }
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return dateLong.format(at);
}
const dateLong = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
