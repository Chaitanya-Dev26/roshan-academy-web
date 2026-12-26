import assert from "node:assert/strict";
import { test } from "node:test";
import { goesLive, needOf, numbers, type LessonState } from "./lesson-state";

const sub = (title: string, more: Partial<LessonState> = {}): LessonState => ({ title, published: false, status: "ready", next: "none", ...more });
const titles = (list: LessonState[]) => list.map((l) => l.title);

test("publishing the first time: every sub module with a title and a finished video", () => {
  assert.deepEqual(titles(goesLive([sub("a"), sub("b", { status: "processing" }), sub(""), sub("c", { status: "none" }), sub("d")])), ["a", "d"]);
  assert.deepEqual(goesLive([]), []);
});

test("publishing again: what was live before, and nothing that was hidden on purpose or added since", () => {
  assert.deepEqual(titles(goesLive([sub("a", { published: true }), sub("hidden on purpose"), sub("b", { published: true, status: "none" }), sub("new")])), ["a", "b"]);
});

test("what needs the admin", () => {
  assert.equal(needOf(sub("a"), true), "ready");
  assert.equal(needOf(sub(""), true), null, "nothing without a title can be published");
  assert.equal(needOf(sub("a"), false), null, "hidden with its whole module");
  assert.equal(needOf(sub("a", { published: true }), true), null);
  assert.equal(needOf(sub("a", { published: true, status: "none" }), true), "empty");
  assert.equal(needOf(sub("a", { published: true, status: "processing" }), true), null);
  assert.equal(needOf(sub("a", { status: "failed" }), false), "failed", "also in a hidden module");
  assert.equal(needOf(sub("a", { status: "uploading" }), false), "stuck");
});

test("a problem with a replacement counts, although the current video still plays", () => {
  assert.equal(needOf(sub("a", { published: true, next: "failed" }), true), "failed");
  assert.equal(needOf(sub("a", { published: true, next: "uploading" }), true), "stuck");
  assert.equal(needOf(sub("a", { published: true, next: "processing" }), true), null);
});

test("numbers are the ones students see", () => {
  const list = [{ published: true }, { published: false }, { published: true }];
  assert.deepEqual(numbers(list), [1, null, 2]);
  assert.deepEqual(numbers(list, true), [1, 2, 3]);
});
