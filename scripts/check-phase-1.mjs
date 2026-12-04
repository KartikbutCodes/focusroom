import assert from "node:assert/strict";
import {
  computeDailyGoalProgress,
  computeIntentionFinishRate,
} from "../lib/stats.ts";
import { getBreakMicroPrompt } from "../lib/break-prompts.ts";
import { getFocusTrackingMetrics, recordFocusLeave } from "../lib/focus-tracking.ts";
import { getSessionMetadata } from "../lib/session-metadata.ts";

process.env.TZ = "Asia/Kolkata";

function session(overrides = {}) {
  return {
    id: "session-1",
    subjectId: "subject-1",
    startedAt: Date.parse("2026-12-04T09:00:00+05:30"),
    endedAt: Date.parse("2026-12-04T09:25:00+05:30"),
    plannedMs: 25 * 60_000,
    actualFocusedMs: 25 * 60_000,
    completed: true,
    ...overrides,
  };
}

// Daily progress includes only today's saved time and an unsaved active session.
{
  const now = Date.parse("2026-12-04T10:00:00+05:30");
  const progress = computeDailyGoalProgress(
    [
      session({ startedAt: Date.parse("2026-12-03T23:50:00+05:30") }),
      session({ actualFocusedMs: 45 * 60_000 }),
      session({ startedAt: now + 60_000, actualFocusedMs: 90 * 60_000 }),
    ],
    now,
    120,
    15 * 60_000,
  );
  assert.equal(progress.focusedMs, 60 * 60_000);
  assert.equal(progress.progress, 0.5);
  assert.equal(progress.remainingMs, 60 * 60_000);
  assert.equal(progress.reached, false);

  const empty = computeDailyGoalProgress([], now, 120);
  assert.equal(empty.focusedMs, 0);
  assert.equal(empty.progress, 0);
  assert.equal(empty.remainingMs, empty.goalMs);

  const clampedGoal = computeDailyGoalProgress(
    [session({ actualFocusedMs: 60_000 })],
    now,
    0,
  );
  assert.equal(clampedGoal.goalMs, 60_000);
  assert.equal(clampedGoal.reached, true);
}

// Finish rate counts intention sessions with a response, including partial/no.
{
  const rate = computeIntentionFinishRate([
    session({ intention: "Read a chapter", intentionResult: "yes" }),
    session({ intention: "Solve problems", intentionResult: "partly" }),
    session({ intention: "Review notes", intentionResult: "no" }),
    session({
      completed: false,
      intention: "Incomplete session",
      intentionResult: "yes",
    }),
    session({ intention: "No response" }),
    session({ intention: "   ", intentionResult: "yes" }),
    session({ intentionResult: "yes" }),
  ]);
  assert.deepEqual(rate, { percentage: 33, ratedCount: 3 });
  assert.deepEqual(computeIntentionFinishRate([]), {
    percentage: null,
    ratedCount: 0,
  });
}

// Break prompts rotate predictably and handle invalid indexes.
{
  assert.equal(getBreakMicroPrompt(0), getBreakMicroPrompt(4));
  assert.equal(getBreakMicroPrompt(Number.NaN), getBreakMicroPrompt(0));
  assert.equal(getBreakMicroPrompt(-1), getBreakMicroPrompt(0));
  assert.notEqual(getBreakMicroPrompt(0), getBreakMicroPrompt(1));
}

// Reading mode omits idle time while continuing to record tab departures.
{
  const startedAt = Date.parse("2026-12-04T09:00:00+05:30");
  const state = {
    presetId: "pomodoro",
    customDurations: { focusMinutes: 25, breakMinutes: 5 },
    phase: "focus",
    status: "running",
    startedAt,
    durationMs: 25 * 60_000,
    remainingMsWhenPaused: null,
    completedFocusCount: 0,
    sessionStartedAt: startedAt,
    sessionPlannedMs: 25 * 60_000,
    accumulatedFocusMs: 0,
    activeSubjectId: "subject-1",
    sessionIntention: "Read one chapter",
    readingMode: true,
    distractions: 0,
    awayMs: 0,
    idleMs: 0,
    awayStartedAt: null,
    lastActivityAt: startedAt,
  };
  assert.equal(
    getFocusTrackingMetrics(state, startedAt + 5 * 60_000).idleMs,
    0,
  );

  const away = recordFocusLeave(state, startedAt + 3 * 60_000);
  assert.equal(away.distractions, 1);
  assert.equal(
    getFocusTrackingMetrics(away, startedAt + 5 * 60_000).awayMs,
    2 * 60_000,
  );

  assert.deepEqual(getSessionMetadata(state), {
    mode: "reading",
    intention: "Read one chapter",
  });
  assert.deepEqual(getSessionMetadata({ readingMode: false }), {});
}

console.log("Phase 1 checks passed.");
