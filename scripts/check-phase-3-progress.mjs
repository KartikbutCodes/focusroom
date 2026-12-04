import assert from "node:assert/strict";
import { deriveProgressBadges } from "../lib/progress.ts";

const badge = (badges, id) => badges.find((item) => item.id === id);
const session = (id, startedAt, overrides = {}) => ({
  id,
  subjectId: "math",
  startedAt,
  endedAt: startedAt + 60_000,
  plannedMs: 60_000,
  actualFocusedMs: 60_000,
  completed: true,
  distractions: 0,
  awayMs: 0,
  idleMs: 0,
  ...overrides,
});

const empty = deriveProgressBadges([]);
assert.equal(empty.length, 9);
assert.equal(badge(empty, "first-session").earned, false);

const base = new Date(2026, 0, 1, 22, 30).getTime();
const sessions = Array.from({ length: 30 }, (_, index) =>
  session(`s${index}`, new Date(2026, 0, 1 + index, 22, 30).getTime(), {
    actualFocusedMs: 2 * 60 * 60 * 1_000,
    awayMs: 0,
    idleMs: 0,
  }),
);
const allBadges = deriveProgressBadges(sessions);
assert.equal(badge(allBadges, "first-session").earned, true);
assert.equal(badge(allBadges, "streak-30").earned, true);
assert.equal(badge(allBadges, "hours-50").earned, true);
assert.equal(badge(allBadges, "night-owl").current, 30);
assert.equal(badge(allBadges, "early-bird").current, 0);
assert.equal(base, sessions[0].startedAt);

const steady = Array.from({ length: 5 }, (_, index) =>
  session(`steady${index}`, base + index * 86_400_000, {
    actualFocusedMs: 54_000,
    awayMs: 6_000,
    idleMs: 0,
  }),
);
assert.equal(badge(deriveProgressBadges(steady), "steady-focus").earned, true);
const legacy = { ...steady[0], distractions: undefined, awayMs: undefined, idleMs: undefined };
assert.equal(badge(deriveProgressBadges([legacy]), "steady-focus").current, 0);

console.log("Phase 3 progress checks passed.");
