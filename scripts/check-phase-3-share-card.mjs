import assert from "node:assert/strict";
import { buildShareCardFacts, formatShareCaption } from "../lib/share-card.ts";

const session = {
  id: "s1", subjectId: "math", startedAt: 1, endedAt: 2,
  plannedMs: 3_600_000, actualFocusedMs: 3_240_000, completed: true,
  distractions: 1, awayMs: 300_000, idleMs: 60_000,
};
const privateFacts = buildShareCardFacts(session, 4, false, "Math");
assert.equal(privateFacts.focusedMs, 3_240_000);
assert.equal(privateFacts.focusScore, 90);
assert.equal(privateFacts.streakDays, 4);
assert.equal(privateFacts.subjectName, null);
assert.doesNotMatch(formatShareCaption(privateFacts), /Math/);

const optedIn = buildShareCardFacts(session, -1, true, "  Math  ");
assert.equal(optedIn.subjectName, "Math");
assert.equal(optedIn.streakDays, 0);
const legacy = buildShareCardFacts({ ...session, awayMs: undefined, distractions: undefined, idleMs: undefined }, 0, false, "Math");
assert.equal(legacy.focusScore, null);
assert.equal(legacy.subjectName, null);
console.log("Phase 3 share-card checks passed.");
