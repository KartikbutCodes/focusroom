import type { PersistedTimerState, StrictModeSettings } from "./types";

export const IDLE_TIMEOUT_MS = 2 * 60_000;

export const DEFAULT_STRICT_MODE_SETTINGS: StrictModeSettings = {
  enabled: false,
  thresholdMinutes: 5,
};

export function getIdleThresholdMs(
  strictMode: StrictModeSettings = DEFAULT_STRICT_MODE_SETTINGS,
): number {
  return strictMode.enabled
    ? strictMode.thresholdMinutes * 60_000
    : IDLE_TIMEOUT_MS;
}

export function computeSessionFocusOutcome(
  elapsedMs: number,
  tracking: FocusTrackingMetrics,
  strictModeEnabled: boolean,
): {
  actualFocusedMs: number;
  focusScore: number | null;
} {
  const safeElapsed = Math.max(0, elapsedMs);
  const awayMs = Math.min(safeElapsed, Math.max(0, tracking.awayMs));
  const idleMs = Math.min(
    Math.max(0, safeElapsed - awayMs),
    Math.max(0, tracking.idleMs),
  );
  const actualFocusedMs = strictModeEnabled
    ? Math.max(0, safeElapsed - awayMs - idleMs)
    : Math.max(0, safeElapsed - awayMs);
  const denominator = strictModeEnabled
    ? actualFocusedMs + awayMs + idleMs
    : actualFocusedMs + awayMs;
  const focusScore =
    denominator > 0 ? Math.round((actualFocusedMs / denominator) * 100) : null;
  return { actualFocusedMs, focusScore };
}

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
  idleThresholdMs = IDLE_TIMEOUT_MS,
): number {
  if (
    state.phase !== "focus" ||
    state.status !== "running" ||
    state.awayStartedAt !== null ||
    state.lastActivityAt === null
  ) {
    return 0;
  }

  const endAt = getTrackingEndAt(state, now);
  const idleStartAt = Math.max(
    state.lastActivityAt + idleThresholdMs,
    state.startedAt ?? state.lastActivityAt,
  );
  return Math.max(0, endAt - idleStartAt);
}

export function getFocusTrackingMetrics(
  state: PersistedTimerState,
  now: number,
  idleThresholdMs = IDLE_TIMEOUT_MS,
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
    Math.max(0, state.idleMs) + getPendingIdleMs(state, now, idleThresholdMs),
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
  idleThresholdMs = IDLE_TIMEOUT_MS,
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
  const metrics = getFocusTrackingMetrics(state, endAt, idleThresholdMs);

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
  idleThresholdMs = IDLE_TIMEOUT_MS,
): PersistedTimerState {
  if (state.phase !== "focus" || state.status !== "running") return state;

  const activityAt = getTrackingEndAt(state, now);
  const metrics = getFocusTrackingMetrics(state, activityAt, idleThresholdMs);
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
  idleThresholdMs = IDLE_TIMEOUT_MS,
): PersistedTimerState {
  const metrics = getFocusTrackingMetrics(state, now, idleThresholdMs);
  return {
    ...state,
    distractions: metrics.distractions,
    awayMs: metrics.awayMs,
    idleMs: metrics.idleMs,
    awayStartedAt: null,
    lastActivityAt: null,
  };
}
