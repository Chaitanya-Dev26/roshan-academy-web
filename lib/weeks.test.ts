import { test } from "node:test";
import assert from "node:assert/strict";
import { dayKey, lastWeeks, perWeek, timeAgo, weekday } from "./weeks";

// Saturday 26 Dec 2026, 01:00 in India, which is still Friday in UTC
const now = new Date("2026-12-25T19:30:00Z");

test("days are counted in India time", () => {
  assert.equal(dayKey(now), "2026-12-26");
  assert.equal(weekday("2026-12-26"), 5);
});

test("weeks start on Monday and end with this week", () => {
  const w = lastWeeks(now, 3);
  assert.deepEqual(w.map((x) => x.start), ["2026-12-07", "2026-12-14", "2026-12-21"]);
  assert.deepEqual(w.map((x) => x.current), [false, false, true]);
  assert.equal(w[2]!.range, "21 Dec – 27 Dec");
});

test("daily totals add up into weeks, across a year end too", () => {
  const w = lastWeeks(new Date("2027-01-02T06:00:00Z"), 2);
  const points = perWeek(w, [
    { day: "2026-12-20", value: 100 }, // before the range
    { day: "2026-12-27", value: 2 },
    { day: "2026-12-28", value: 3 },
    { day: "2027-01-02", value: 4 },
  ]);
  assert.deepEqual(points.map((p) => p.value), [2, 7]);
});

test("timeAgo counts days by the date in India, not by 24 hours", () => {
  const at = (iso: string) => timeAgo(new Date(iso), now);
  assert.equal(at("2026-12-25T19:29:40Z"), "just now");
  assert.equal(at("2026-12-25T18:45:00Z"), "45 min ago");
  // 3 hours earlier is still "yesterday": it's 01:00 in India now
  assert.equal(at("2026-12-25T16:30:00Z"), "yesterday");
  assert.equal(at("2026-12-22T10:00:00Z"), "4 days ago");
  assert.equal(at("2026-11-30T10:00:00Z"), "30 Nov 2026");
});
