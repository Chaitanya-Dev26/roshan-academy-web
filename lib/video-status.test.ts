import { test } from "node:test";
import assert from "node:assert/strict";
import { canMove, fromBunnyStatus } from "./video-status";

test("Bunny's API status numbers (not the webhook's)", () => {
  assert.equal(fromBunnyStatus(0), "uploading");
  assert.equal(fromBunnyStatus(1), "processing");
  assert.equal(fromBunnyStatus(3), "processing"); // Transcoding: was read as "ready" before
  assert.equal(fromBunnyStatus(4), "ready");
  assert.equal(fromBunnyStatus(5), "failed");
  assert.equal(fromBunnyStatus(6), "failed"); // UploadFailed: was read as "uploading" before
  assert.equal(fromBunnyStatus(8), "ready");
  assert.equal(fromBunnyStatus(42), null);
});

test("late updates can't move a video backwards", () => {
  assert.equal(canMove("ready", "processing"), false);
  assert.equal(canMove("ready", "failed"), false);
  assert.equal(canMove("processing", "uploading"), false);
  assert.equal(canMove("uploading", "processing"), true);
  assert.equal(canMove("failed", "ready"), true);
});
