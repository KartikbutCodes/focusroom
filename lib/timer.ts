import type {
  CustomDurations,
  PersistedTimerState,
  StrictModeSettings,
  StudySession,
  TimerPhase,
  TimerPresetId,
} from "./types";
import {
  computeSessionFocusOutcome,
  DEFAULT_STRICT_MODE_SETTINGS,
  getFocusTrackingMetrics,
  getIdleThresholdMs,
  recordFocusLeave,
  resetFocusTracking,
} from "./focus-tracking";
import { getSessionMetadata } from "./session-metadata";

export interface TimerPreset {
  id: TimerPresetId;
  label: string;
  focusMinutes: number;
  breakMinutes: number;
}

export const TIMER_PRESETS: Record<TimerPresetId, TimerPreset> = {
  pomodoro: {
    id: "pomodoro",
    label: "Pomodoro",
    focusMinutes: 25,
    breakMinutes: 5,
  },
  "deep-work": {
    id: "deep-work",
    label: "Deep work",
    focusMinutes: 50,
    breakMinutes: 10,
  },
  custom: {
    id: "custom",
    label: "Custom",
    focusMinutes: 30,
    breakMinutes: 5,
  },
};

export const DEFAULT_CUSTOM_DURATIONS: CustomDurations = {
  focusMinutes: 30,
  breakMinutes: 5,
};

export function clampMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function getPhaseMinutes(
  presetId: TimerPresetId,
  customDurations: CustomDurations,
  phase: TimerPhase,
): number {
  if (presetId === "custom") {
    return phase === "focus"
      ? clampMinutes(customDurations.focusMinutes, 1, 180)
      : clampMinutes(customDurations.breakMinutes, 1, 60);
  }
  const preset = TIMER_PRESETS[presetId];
  return phase === "focus" ? preset.focusMinutes : preset.breakMinutes;
}

export function getPhaseDurationMs(
  presetId: TimerPresetId,
  customDurations: CustomDurations,
  phase: TimerPhase,
): number {
  return getPhaseMinutes(presetId, customDurations, phase) * 60_000;
}

export function createInitialTimerState(
  presetId: TimerPresetId = "pomodoro",
  customDurations: CustomDurations = DEFAULT_CUSTOM_DURATIONS,
): PersistedTimerState {
  const durationMs = getPhaseDurationMs(presetId, customDurations, "focus");
  return {
    presetId,
    customDurations,
    phase: "focus",
    status: "idle",
    startedAt: null,
    durationMs,
    remainingMsWhenPaused: null,
    completedFocusCount: 0,
    sessionStartedAt: null,
    sessionPlannedMs: null,
    accumulatedFocusMs: 0,
    activeSubjectId: null,
    distractions: 0,
    awayMs: 0,
    idleMs: 0,
    awayStartedAt: null,
    lastActivityAt: null,
  };
}

export function createJoinedFocusState(
  current: PersistedTimerState,
  startedAt: number,
  durationMs: number,
  activeSubjectId: string | null,
  breakDurationMs?: number,
  completedFocusCount = 0,
): PersistedTimerState | null {
  const durationMinutes = Math.round(durationMs / 60_000);
  if (
    !Number.isFinite(startedAt) ||
    !Number.isFinite(durationMs) ||
    durationMinutes < 1 ||
    durationMinutes > 180 ||
    Math.abs(durationMs - durationMinutes * 60_000) > 1000
  ) {
    return null;
  }

  const breakMinutes =
    typeof breakDurationMs === "number" && Number.isFinite(breakDurationMs)
      ? clampMinutes(Math.round(breakDurationMs / 60_000), 1, 60)
      : current.customDurations.breakMinutes;

  const customDurations = {
    focusMinutes: durationMinutes,
    breakMinutes,
  };
  return {
    ...resetFocusTracking(current, Date.now()),
    presetId: "custom",
    customDurations,
    phase: "focus",
    status: "running",
    startedAt,
    durationMs,
    remainingMsWhenPaused: null,
    completedFocusCount: Math.max(0, Math.floor(completedFocusCount)),
    sessionStartedAt: startedAt,
    sessionPlannedMs: durationMs,
    accumulatedFocusMs: 0,
    activeSubjectId,
    awayStartedAt: null,
    lastActivityAt: Date.now(),
  };
}

/**
 * Computes remaining time from absolute timestamps rather than decremented ticks,
 * so background tab throttling cannot cause timer drift.
 */
export function computeRemainingMs(
  state: PersistedTimerState,
  now: number,
): number {
  if (state.status === "running" && state.startedAt !== null) {
    return Math.max(0, state.startedAt + state.durationMs - now);
  }
  if (state.status === "paused" && state.remainingMsWhenPaused !== null) {
    return Math.max(0, state.remainingMsWhenPaused);
  }
  return Math.max(0, state.durationMs);
}

/**
 * Returns actual focused ms elapsed in the current focus session,
 * excluding any time spent paused.
 */
export function computeActualFocusedMs(
  state: PersistedTimerState,
  now: number,
): number {
  if (state.phase !== "focus" || state.status === "idle") {
    return 0;
  }
  if (state.status === "paused") {
    return Math.max(0, state.accumulatedFocusMs);
  }
  if (state.status === "running" && state.startedAt !== null) {
    const segmentElapsed = Math.max(
      0,
      Math.min(state.durationMs, now - state.startedAt),
    );
    return state.accumulatedFocusMs + segmentElapsed;
  }
  return 0;
}

/**
 * Builds an incomplete session record when a running or paused focus session
 * is stopped/reset early. Break phases and sub-1s clicks are ignored.
 */
export function buildInterruptedSession(
  state: PersistedTimerState,
  now: number,
  fallbackSubjectId: string | null,
  strictMode: StrictModeSettings = DEFAULT_STRICT_MODE_SETTINGS,
): Omit<StudySession, "id"> | null {
  if (state.phase !== "focus" || state.status === "idle") {
    return null;
  }
  const elapsedMs = computeActualFocusedMs(state, now);
  const idleThresholdMs = getIdleThresholdMs(strictMode);
  const tracking = getFocusTrackingMetrics(state, now, idleThresholdMs);
  const { actualFocusedMs, focusScore } = computeSessionFocusOutcome(
    elapsedMs,
    tracking,
    strictMode.enabled,
  );
  if (elapsedMs < 1000) {
    return null;
  }
  const subjectId = state.activeSubjectId ?? fallbackSubjectId;
  if (!subjectId) {
    return null;
  }
  const plannedMs =
    state.sessionPlannedMs ??
    getPhaseDurationMs(state.presetId, state.customDurations, "focus");

  return {
    subjectId,
    startedAt: state.sessionStartedAt ?? state.startedAt ?? now,
    endedAt: now,
    plannedMs,
    actualFocusedMs,
    completed: false,
    ...(focusScore !== null ? { focusScore } : {}),
    ...(strictMode.enabled ? { strictMode: true } : {}),
    ...getSessionMetadata(state),
    ...tracking,
  };
}

/**
 * Advances through completed phases if `now` is past `startedAt + durationMs`,
 * emitting completed Focus session records (never Break phases).
 */
export function advanceTimerIfElapsed(
  state: PersistedTimerState,
  now: number,
  fallbackSubjectId: string | null = null,
  isWindowActive = true,
  strictMode: StrictModeSettings = DEFAULT_STRICT_MODE_SETTINGS,
): {
  state: PersistedTimerState;
  switchedPhases: number;
  completedSessions: Omit<StudySession, "id">[];
} {
  if (state.status !== "running" || state.startedAt === null) {
    return { state, switchedPhases: 0, completedSessions: [] };
  }

  let current = state;
  let switchedPhases = 0;
  const completedSessions: Omit<StudySession, "id">[] = [];
  const MAX_CATCHUP_STEPS = 24;
  const idleThresholdMs = getIdleThresholdMs(strictMode);

  while (
    current.status === "running" &&
    current.startedAt !== null &&
    now >= current.startedAt + current.durationMs &&
    switchedPhases < MAX_CATCHUP_STEPS
  ) {
    const endedAt = current.startedAt + current.durationMs;

    if (current.phase === "focus") {
      const subjectId = current.activeSubjectId ?? fallbackSubjectId;
      const tracking = getFocusTrackingMetrics(
        current,
        endedAt,
        idleThresholdMs,
      );
      const elapsedMs = current.accumulatedFocusMs + current.durationMs;
      const { actualFocusedMs, focusScore } = computeSessionFocusOutcome(
        elapsedMs,
        tracking,
        strictMode.enabled,
      );
      const plannedMs = current.sessionPlannedMs ?? actualFocusedMs;
      if (subjectId) {
        completedSessions.push({
          subjectId,
          startedAt: current.sessionStartedAt ?? current.startedAt,
          endedAt,
          plannedMs,
          actualFocusedMs,
          completed: true,
          ...(focusScore !== null ? { focusScore } : {}),
          ...(strictMode.enabled ? { strictMode: true } : {}),
          ...getSessionMetadata(current),
          ...tracking,
        });
      }
    }

    const nextPhase: TimerPhase = current.phase === "focus" ? "break" : "focus";
    const nextDurationMs = getPhaseDurationMs(
      current.presetId,
      current.customDurations,
      nextPhase,
    );

    switchedPhases += 1;

    current = {
      ...current,
      phase: nextPhase,
      startedAt: endedAt,
      durationMs: nextDurationMs,
      remainingMsWhenPaused: null,
      completedFocusCount:
        current.phase === "focus"
          ? current.completedFocusCount + 1
          : current.completedFocusCount,
      sessionStartedAt: nextPhase === "focus" ? endedAt : null,
      sessionPlannedMs: nextPhase === "focus" ? nextDurationMs : null,
      sessionIntention: undefined,
      accumulatedFocusMs: 0,
      activeSubjectId: nextPhase === "focus" ? fallbackSubjectId : null,
    };
    current = resetFocusTracking(
      current,
      nextPhase === "focus" ? endedAt : null,
    );
    if (nextPhase === "focus" && !isWindowActive) {
      current = recordFocusLeave(current, endedAt, idleThresholdMs);
    }
  }

  // If the tab sat closed beyond the catch-up cap, reset cleanly and keep only
  // the single active focus session the user intentionally started.
  if (
    switchedPhases >= MAX_CATCHUP_STEPS &&
    current.startedAt !== null &&
    now >= current.startedAt + current.durationMs
  ) {
    const freshDuration = getPhaseDurationMs(
      current.presetId,
      current.customDurations,
      "focus",
    );
    current = {
      ...current,
      phase: "focus",
      status: "idle",
      startedAt: null,
      durationMs: freshDuration,
      remainingMsWhenPaused: null,
      sessionStartedAt: null,
      sessionPlannedMs: null,
      accumulatedFocusMs: 0,
      activeSubjectId: null,
      distractions: 0,
      awayMs: 0,
      idleMs: 0,
      awayStartedAt: null,
      lastActivityAt: null,
    };
    return {
      state: current,
      switchedPhases,
      completedSessions: completedSessions.slice(0, 1),
    };
  }

  return { state: current, switchedPhases, completedSessions };
}

export function formatClock(ms: number): string {
  // Ceil partial seconds so 25:00 stays visible at start and switches cleanly at 00:00.
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
