import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionsOverLimit } from "./device-limit";

const now = new Date("2026-12-16T12:00:00Z");
const at = (h: number) => new Date(now.getTime() - h * 3_600_000);
const later = new Date(now.getTime() + 86_400_000);
const s = (id: string, hoursAgo: number, expiresAt = later) => ({ id, updatedAt: at(hoursAgo), expiresAt });

test("one other device is fine with a limit of 2", () => {
  assert.deepEqual(sessionsOverLimit([s("new", 0), s("phone", 5)], "new", now), []);
});

test("a third login ends the device used longest ago", () => {
  assert.deepEqual(sessionsOverLimit([s("new", 0), s("phone", 1), s("laptop", 30)], "new", now), ["laptop"]);
});

test("many old sessions: keep only the most recent other one", () => {
  const ids = sessionsOverLimit([s("a", 50), s("new", 0), s("b", 2), s("c", 10)], "new", now);
  assert.deepEqual(ids.sort(), ["a", "c"]);
});

test("expired sessions don't count and aren't returned", () => {
  assert.deepEqual(sessionsOverLimit([s("new", 0), s("old", 1, at(0.5)), s("phone", 3)], "new", now), []);
});

test("the new session is kept even if its timestamp is older", () => {
  assert.deepEqual(sessionsOverLimit([s("new", 9), s("phone", 1)], "new", now), []);
});

test("a higher limit keeps more", () => {
  assert.deepEqual(sessionsOverLimit([s("new", 0), s("a", 1), s("b", 2), s("c", 3)], "new", now, 3), ["c"]);
});
