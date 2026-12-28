import assert from "node:assert/strict";
import {
  groupQueueErrorMessage,
  normalizeGroupQueueItems,
  orderGroupQueue,
} from "../lib/music/queue-order.ts";

const groupId = "group-1";
const row = (id, createdAt, overrides = {}) => ({
  id,
  group_id: groupId,
  video_id: "dQw4w9WgXcQ",
  title: `Song ${id}`,
  added_by: "user-1",
  played: false,
  created_at: createdAt,
  ...overrides,
});

const songs = normalizeGroupQueueItems(
  [
    row("newer-one-vote", "2026-12-19T10:02:00.000Z"),
    row("older-one-vote", "2026-12-19T10:01:00.000Z"),
    row("two-votes", "2026-12-19T10:03:00.000Z"),
    row("bad-id", "2026-12-19T10:00:00.000Z", {
      video_id: "not-a-video",
    }),
    row("wrong-group", "2026-12-19T10:00:00.000Z", {
      group_id: "another-group",
    }),
    row("played", "2026-12-19T10:00:00.000Z", { played: true }),
    row("long-title", "2026-12-19T10:00:00.000Z", { title: "x".repeat(121) }),
    row("bad-date", "not-a-date"),
  ],
  [
    { queue_id: "newer-one-vote", user_id: "user-1" },
    { queue_id: "older-one-vote", user_id: "user-2" },
    { queue_id: "two-votes", user_id: "user-1" },
    { queue_id: "two-votes", user_id: "user-2" },
    { queue_id: "two-votes", user_id: "user-2" },
    { queue_id: "not-in-queue", user_id: "user-3" },
    { queue_id: "older-one-vote", user_id: "" },
  ],
  groupId,
);

assert.deepEqual(
  orderGroupQueue(songs).map((song) => song.id),
  ["two-votes", "older-one-vote", "newer-one-vote"],
  "Sort by vote count descending, then oldest timestamp first",
);
assert.equal(songs.find((song) => song.id === "two-votes")?.votes.length, 2);
assert.deepEqual(normalizeGroupQueueItems([], [], groupId), []);
assert.deepEqual(normalizeGroupQueueItems({}, [], groupId), []);
assert.equal(
  groupQueueErrorMessage(new Error("Each member can add up to 5 waiting songs")),
  "You can have up to 5 waiting songs at a time.",
);
assert.equal(
  groupQueueErrorMessage(new Error("The group queue cannot exceed 100 songs")),
  "This group has reached its 100-song waiting queue limit.",
);

console.log("Music queue ordering and validation checks passed.");
