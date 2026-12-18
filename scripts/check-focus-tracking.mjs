import assert from "node:assert/strict";
import {
  computeSessionFocusOutcome,
  getFocusTrackingMetrics,
  getIdleThresholdMs,
  IDLE_TIMEOUT_MS,
  recordFocusActivity,
  recordFocusLeave,
} from "../lib/focus-tracking.ts";
import { computeFocusScore } from "../lib/stats.ts";

const MIN = 60_000;

function makeRunningFocusState(startAt, durationMinutes = 25) {
  return {
    presetId: "pomodoro",
    customDurations: { focusMinutes: 30, breakMinutes: 5 },
    phase: "focus",
    status: "running",
    startedAt: startAt,
    durationMs: durationMinutes * MIN,
    remainingMsWhenPaused: null,
    completedFocusCount: 0,
    sessionStartedAt: startAt,
    sessionPlannedMs: durationMinutes * MIN,
    accumulatedFocusMs: 0,
    activeSubjectId: "sub-1",
    distractions: 0,
    awayMs: 0,
    idleMs: 0,
    awayStartedAt: null,
    lastActivityAt: startAt,
  };
}

// 1. Strict off with long idle: idleMs is recorded, NOT subtracted from focused time or score
{
  const start = 1_700_000_000_000;
  const state = makeRunningFocusState(start, 25);
  const end = start + 25 * MIN; // 25m with no input -> 23m idle beyond 2m timeout
  const strictOff = { enabled: false, thresholdMinutes: 5 };
  const tracking = getFocusTrackingMetrics(state, end, getIdleThresholdMs(strictOff));
  assert.equal(tracking.idleMs, 23 * MIN, "idleMs should record time beyond 2m");
  assert.equal(tracking.awayMs, 0);

  const outcome = computeSessionFocusOutcome(25 * MIN, tracking, strictOff.enabled);
  assert.equal(
    outcome.actualFocusedMs,
    25 * MIN,
    "Strict off must NOT subtract idleMs from focused time",
  );
  assert.equal(outcome.focusScore, 100, "Strict off must NOT lower focus score for idle");
}

// 2. Strict on with idle under and over the threshold (5m)
{
  const start = 1_700_000_000_000;
  const strictOn5 = { enabled: true, thresholdMinutes: 5 };
  const thresholdMs = getIdleThresholdMs(strictOn5);
  assert.equal(thresholdMs, 5 * MIN);

  // Under threshold: 4m without input
  const stateUnder = makeRunningFocusState(start, 25);
  const trackingUnder = getFocusTrackingMetrics(stateUnder, start + 4 * MIN, thresholdMs);
  assert.equal(trackingUnder.idleMs, 0, "Idle under threshold must be 0");
  const outcomeUnder = computeSessionFocusOutcome(4 * MIN, trackingUnder, true);
  assert.equal(outcomeUnder.actualFocusedMs, 4 * MIN);
  assert.equal(outcomeUnder.focusScore, 100);

  // Over threshold: 15m without input in a 25m session -> 10m unfocused idle
  const stateOver = makeRunningFocusState(start, 25);
  const trackingOver = getFocusTrackingMetrics(stateOver, start + 15 * MIN, thresholdMs);
  assert.equal(trackingOver.idleMs, 10 * MIN, "Only idle beyond 5m threshold counts");
  const outcomeOver = computeSessionFocusOutcome(15 * MIN, trackingOver, true);
  assert.equal(outcomeOver.actualFocusedMs, 5 * MIN);
  assert.equal(outcomeOver.focusScore, 33);
}

// 3. Idle while the tab is hidden must not be counted twice
{
  const start = 1_700_000_000_000;
  let state = makeRunningFocusState(start, 25);
  // Active for 1m, then leave tab for 10m (while hidden there is no input, must only be awayMs)
  state = recordFocusLeave(state, start + 1 * MIN, IDLE_TIMEOUT_MS);
  state = recordFocusActivity(state, start + 11 * MIN, IDLE_TIMEOUT_MS);
  assert.equal(state.distractions, 1);
  assert.equal(state.awayMs, 10 * MIN, "Hidden time should be recorded as awayMs");
  assert.equal(state.idleMs, 0, "Hidden time must NOT also be counted as idleMs");
}

// 4. Session ending while idle: clamped at startedAt + durationMs
{
  const start = 1_700_000_000_000;
  const state = makeRunningFocusState(start, 10);
  // Check 30m after start (20m past end)
  const tracking = getFocusTrackingMetrics(state, start + 30 * MIN, IDLE_TIMEOUT_MS);
  assert.equal(
    tracking.idleMs,
    8 * MIN,
    "Idle time must stop accumulating at session end (10m - 2m = 8m)",
  );
}

// 5. Paused session: idle does not accumulate while paused
{
  const start = 1_700_000_000_000;
  const pausedState = {
    ...makeRunningFocusState(start, 25),
    status: "paused",
    startedAt: null,
    accumulatedFocusMs: 5 * MIN,
    remainingMsWhenPaused: 20 * MIN,
    lastActivityAt: start,
  };
  const tracking = getFocusTrackingMetrics(pausedState, start + 20 * MIN, IDLE_TIMEOUT_MS);
  assert.equal(tracking.idleMs, 0, "Paused session must not accumulate idle time");
  assert.equal(tracking.awayMs, 0);
}

// 6. Old saved session with no strictMode/focusScore field (and optional reading mode)
{
  const oldSession = {
    actualFocusedMs: 18 * MIN,
    distractions: 1,
    awayMs: 2 * MIN,
    idleMs: 5 * MIN,
    mode: "reading",
  };
  // Legacy sessions without stored focusScore keep their legacy score and never crash
  assert.equal(computeFocusScore(oldSession), 72);

  // New session with stored focusScore is never recomputed
  const newStrictOffSession = {
    actualFocusedMs: 23 * MIN,
    distractions: 1,
    awayMs: 2 * MIN,
    idleMs: 10 * MIN,
    focusScore: 92,
  };
  assert.equal(computeFocusScore(newStrictOffSession), 92);
}

console.log(
  "All focus-tracking checks passed (strict off, strict on thresholds, hidden-tab away, session ending while idle, paused, old sessions).",
);
