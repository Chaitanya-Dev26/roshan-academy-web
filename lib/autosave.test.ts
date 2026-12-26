import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { newest, saveNow, saveState, TextSaver, whenSaved } from "./autosave";

// The texts are kept in the browser; this is all they need from one
Object.assign(globalThis, { window: { addEventListener() {}, removeEventListener() {} } });
beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const settle = () => new Promise<void>((done) => setImmediate(done));
/** Longer than the pause it waits for after the last key */
const pause = () => {
  mock.timers.tick(800);
  return settle();
};

let n = 0;
/** A field with a pretend server: `sent` is what it was asked to save, `reply` answers the oldest one */
function field(saved: string, options?: ConstructorParameters<typeof TextSaver>[2]) {
  const name = `field ${++n}`;
  const saver = TextSaver.of(name, saved, options);
  const sent: string[] = [];
  const waiting: ((r: { error?: string }) => void)[] = [];
  saver.use((value) => {
    sent.push(value);
    return new Promise((done) => waiting.push(done));
  });
  const reply = (r: { error?: string } = {}) => {
    waiting.shift()!(r);
    return settle();
  };
  return { name, saver, sent, reply };
}

test("a text is saved once, a moment after the typing stops", async () => {
  const { saver, sent, reply } = field("");
  for (const t of ["P", "Pr", "Price "]) saver.type(t);
  assert.deepEqual(sent, []);
  assert.equal(saveState().phase, "saving");
  await pause();
  assert.deepEqual(sent, ["Price"]);
  await reply();
  assert.equal(saveState().phase, "saved");
  assert.equal(saver.value, "Price ");
});

test("leaving the field saves straight away, and not twice", async () => {
  const { saver, sent, reply } = field("Old");
  saver.type("New");
  saver.leave();
  assert.deepEqual(sent, ["New"]);
  await reply();
  await pause();
  saver.leave();
  assert.deepEqual(sent, ["New"]);
});

test("an older save coming back doesn't undo what was typed since", async () => {
  const { saver, sent, reply } = field("abc");
  saver.type("abcd");
  await pause();
  saver.type("abc"); // Changed their mind while it was being saved
  await reply();
  saver.adopt("abcd");
  assert.equal(saver.value, "abc");
  await pause();
  assert.deepEqual(sent, ["abcd", "abc"]);
  await reply();
  assert.equal(saveState().phase, "saved");
});

test("a text changed somewhere else is taken over, but never replaces unsaved typing", async () => {
  const { saver, reply } = field("one");
  saver.adopt("two");
  assert.equal(saver.value, "two");
  saver.type("three");
  saver.adopt("four");
  assert.equal(saver.value, "three");
  await pause();
  await reply();
});

test("a required text is never saved empty, and comes back when the field is left", async () => {
  const { saver, sent } = field("Price Action", { required: true });
  saver.type("");
  await pause();
  assert.deepEqual(sent, []);
  saver.leave();
  assert.equal(saver.value, "Price Action");
});

test("a failed save is reported, and works on the next try", async () => {
  const { saver, sent, reply } = field("a");
  saver.type("b");
  await pause();
  await reply({ error: "Couldn't save. Check your connection." });
  assert.deepEqual(saveState(), { phase: "failed", error: "Couldn't save. Check your connection." });
  let saved = false;
  void whenSaved().then(() => (saved = true));
  await settle();
  assert.equal(saved, false);
  assert.deepEqual(sent, ["b", "b"]);
  await reply();
  assert.equal(saved, true);
  assert.equal(saveState().phase, "saved");
});

test("other places can show a text while it's being typed", async () => {
  const { name, saver, reply } = field("Old title");
  assert.equal(newest("never opened", "From the server"), "From the server");
  saver.type("New title ");
  assert.equal(newest(name, "Old title"), "New title");
  await pause();
  await reply();
  // Changed somewhere else while the field wasn't open
  assert.equal(newest(name, "Newer still"), "Newer still");
});

test("empty lines being typed in a list aren't a change, and aren't taken away", async () => {
  const { saver, sent, reply } = field("a", { clean: (v) => v.split("\n").filter(Boolean).join("\n") });
  saver.type("a\n");
  await pause();
  assert.deepEqual(sent, []);
  saver.type("a\nb\n");
  await pause();
  assert.deepEqual(sent, ["a\nb"]);
  await reply();
  saver.adopt("a\nb");
  assert.equal(saver.value, "a\nb\n");
});

test("a change that can't reach the server answers with an error instead of throwing", async () => {
  assert.deepEqual(await saveNow(() => Promise.reject(new Error("offline"))), { error: "Couldn't save. Check your connection." });
});

test("two saves that both fail leave nothing marked as saved", async () => {
  const { saver, sent, reply } = field("A");
  saver.type("B");
  await pause();
  saver.type("C");
  await pause();
  assert.deepEqual(sent, ["B", "C"]);
  await reply({ error: "Offline" });
  await reply({ error: "Offline" });
  // "B" never got there either, so it's sent again
  saver.type("B");
  await pause();
  assert.deepEqual(sent, ["B", "C", "B"]);
  await reply();
  assert.equal(saveState().phase, "saved");
});

test("an extra empty line, or going back to what's saved, saves nothing", async () => {
  const { saver, sent } = field("One\nTwo", { clean: (v) => v.split("\n").map((x) => x.trim()).filter(Boolean).join("\n") });
  saver.type("One\nTwo\n");
  assert.notEqual(saveState().phase, "saving");
  await pause();
  saver.type("One\nTwo\nThree");
  assert.equal(saveState().phase, "saving");
  saver.type("One\nTwo");
  assert.equal(saveState().phase, "saved");
  await pause();
  assert.deepEqual(sent, []);
});
