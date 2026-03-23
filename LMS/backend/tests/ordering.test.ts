import test from "node:test";
import assert from "node:assert/strict";
import { getAdjacentVideoIds, getFirstUnlockedVideoId, isVideoLocked } from "../src/utils/ordering.js";

test("first video is never locked", () => {
  const ordered = [{ id: 1, is_completed: false }, { id: 2, is_completed: false }];
  assert.equal(isVideoLocked(ordered, 1), false);
});

test("video locked when prerequisite incomplete", () => {
  const ordered = [{ id: 1, is_completed: false }, { id: 2, is_completed: false }];
  assert.equal(isVideoLocked(ordered, 2), true);
});

test("video unlocked when prerequisite completed", () => {
  const ordered = [{ id: 1, is_completed: true }, { id: 2, is_completed: false }];
  assert.equal(isVideoLocked(ordered, 2), false);
});

test("adjacent ids resolve correctly", () => {
  const ordered = [{ id: 10, is_completed: true }, { id: 11, is_completed: true }, { id: 12, is_completed: false }];
  assert.deepEqual(getAdjacentVideoIds(ordered, 11), { previous_video_id: 10, next_video_id: 12 });
});

test("first unlocked returns first video", () => {
  const ordered = [{ id: 10, is_completed: true }, { id: 11, is_completed: true }, { id: 12, is_completed: false }];
  assert.equal(getFirstUnlockedVideoId(ordered), 10);
});
