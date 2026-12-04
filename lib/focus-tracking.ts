import type { PersistedTimerState } from "./types";

export const IDLE_TIMEOUT_MS = 2 * 60_000;

export interface FocusTrackingMetrics {
  distractions: number;
  awayMs: number;
  idleMs: number;
}

export function resetFocusTracking(
  state: PersistedTimerState,
  lastActivityAt: number | null = null,
): PersistedTimerState {
  return {
    ...state,
    distractions: 0,
    awayMs: 0,
    idleMs: 0,
    awayStartedAt: null,
    lastActivityAt,
  };
}

function getTrackingEndAt(state: PersistedTimerState, now: number): number {
  if (state.status !== "running" || state.startedAt === null) return now;
  return Math.min(now, state.startedAt + state.durationMs);
}

function getPendingIdleMs(
  state: PersistedTimerState,
  now: number,
): number {
  if (
    state.phase !== "focus" ||
    state.status !== "running" ||
    state.awayStartedAt !== null ||
    state.lastActivityAt === null ||
    state.readingMode === true
  ) {
    return 0;
  }

  const endAt = getTrackingEndAt(state, now);
  const idleStartAt = Math.max(
    state.lastActivityAt + IDLE_TIMEOUT_MS,
    state.startedAt ?? state.lastActivityAt,
  );
  return Math.max(0, endAt - idleStartAt);
}

export function getFocusTrackingMetrics(
  state: PersistedTimerState,
  now: number,
): FocusTrackingMetrics {
  const endAt = getTrackingEndAt(state, now);
  const awayStartAt = state.awayStartedAt;
  const pendingAwayMs =
    awayStartAt === null
      ? 0
      : Math.max(
          0,
          endAt - Math.max(awayStartAt, state.startedAt ?? awayStartAt),
        );
  const availableMs =
    state.accumulatedFocusMs +
    (state.status === "running" && state.startedAt !== null
      ? Math.max(
          0,
          Math.min(state.durationMs, endAt - state.startedAt),
        )
      : 0);
  const awayMs = Math.min(
    availableMs,
    Math.max(0, state.awayMs) + pendingAwayMs,
  );
  const idleMs = Math.min(
    Math.max(0, availableMs - awayMs),
    Math.max(0, state.idleMs) + getPendingIdleMs(state, now),
  );

  return {
    distractions: Math.max(0, state.distractions),
    awayMs,
    idleMs,
  };
}

export function recordFocusLeave(
  state: PersistedTimerState,
  now: number,
): PersistedTimerState {
  if (
    state.phase !== "focus" ||
    state.status !== "running" ||
    state.startedAt === null ||
    state.awayStartedAt !== null
  ) {
    return state;
  }

  const endAt = getTrackingEndAt(state, now);
  if (endAt <= state.startedAt || now >= state.startedAt + state.durationMs) {
    return state;
  }
  const metrics = getFocusTrackingMetrics(state, endAt);

  return {
    ...state,
    distractions: metrics.distractions + 1,
    awayMs: metrics.awayMs,
    idleMs: metrics.idleMs,
    awayStartedAt: endAt,
  };
}

export function recordFocusActivity(
  state: PersistedTimerState,
  now: number,
): PersistedTimerState {
  if (state.phase !== "focus" || state.status !== "running") return state;

  const activityAt = getTrackingEndAt(state, now);
  const metrics = getFocusTrackingMetrics(state, activityAt);
  return {
    ...state,
    distractions: metrics.distractions,
    awayMs: metrics.awayMs,
    idleMs: metrics.idleMs,
    awayStartedAt: null,
    lastActivityAt: activityAt,
  };
}

export function stopFocusTracking(
  state: PersistedTimerState,
  now: number,
): PersistedTimerState {
  const metrics = getFocusTrackingMetrics(state, now);
  return {
    ...state,
    distractions: metrics.distractions,
    awayMs: metrics.awayMs,
    idleMs: metrics.idleMs,
    awayStartedAt: null,
    lastActivityAt: null,
  };
}
