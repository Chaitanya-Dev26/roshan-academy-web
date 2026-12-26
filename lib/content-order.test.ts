import { test } from "node:test";
import assert from "node:assert/strict";
import { byName, fileSize, madeFrom, placeAt, titleFromFile, uniqueSlug } from "./content-order";

test("placeAt moves an item and keeps the others in order", () => {
  const [a, b, c] = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(placeAt([a, b, c], a, 2).map((x) => x.id), ["b", "c", "a"]);
  assert.deepEqual(placeAt([a, b, c], c, 0).map((x) => x.id), ["c", "a", "b"]);
  // Out of range goes to the nearest end; an item from another list is added
  assert.deepEqual(placeAt([a, b], c, 99).map((x) => x.id), ["a", "b", "c"]);
  assert.deepEqual(placeAt([a, b], c, -1).map((x) => x.id), ["c", "a", "b"]);
});

test("uniqueSlug adds a number only when needed", () => {
  assert.equal(uniqueSlug("Price Action", []), "price-action");
  assert.equal(uniqueSlug("Price Action", ["price-action"]), "price-action-2");
  assert.equal(uniqueSlug("Price Action", ["price-action", "price-action-2"]), "price-action-3");
  // Titles without any a–z or 0–9 still get an address
  assert.equal(uniqueSlug("शुरुआत", []), "lesson");
});

test("titleFromFile makes a readable title", () => {
  assert.equal(titleFromFile("03 - reading_a_candlestick.mp4"), "Reading a candlestick");
  assert.equal(titleFromFile("order-types-explained.MOV"), "Order types explained");
  assert.equal(titleFromFile("1.2 Pin bars - part 2.mp4"), "Pin bars - part 2");
  assert.equal(titleFromFile("20 EMA setup.mp4"), "EMA setup");
  assert.equal(titleFromFile("02_second-clip.webm"), "Second clip");
  assert.equal(titleFromFile("04 Multi-timeframe analysis.mp4"), "Multi-timeframe analysis");
  assert.equal(titleFromFile("07.mp4"), "07");
});

test("byName sorts numbers as numbers", () => {
  assert.deepEqual([{ name: "10 b.mp4" }, { name: "2 a.mp4" }, { name: "1.mp4" }].sort(byName).map((f) => f.name), ["1.mp4", "2 a.mp4", "10 b.mp4"]);
});

test("fileSize", () => {
  assert.equal(fileSize(842_000_000), "842 MB");
  assert.equal(fileSize(1_430_000_000), "1.4 GB");
  assert.equal(fileSize(500), "1 KB");
});

test("madeFrom tells an automatic address from one typed by hand", () => {
  assert.equal(madeFrom("price-action", "Price Action"), true);
  assert.equal(madeFrom("price-action-2", "Price Action"), true);
  assert.equal(madeFrom("price-action-2025", "Price Action"), false);
  assert.equal(madeFrom("price-action-basics", "Price Action"), false);
  assert.equal(madeFrom("my-own", "Price Action"), false);
  // New ones have no title yet
  assert.equal(madeFrom("module", "", "module"), true);
  assert.equal(madeFrom("module-3", "", "module"), true);
});
