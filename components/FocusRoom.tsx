"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { useAuth } from "@/components/AuthProvider";
import { ExamCountdown } from "@/components/ExamCountdown";
import { FocusTimer } from "@/components/FocusTimer";
import { useGroupPresence } from "@/components/GroupPresenceProvider";
import { NotesPanel } from "@/components/NotesPanel";
import { PresetSelector } from "@/components/PresetSelector";
import { SkyBackground } from "@/components/SkyBackground";
import { SubjectSelector } from "@/components/SubjectSelector";
import { computeExamCountdown, computeSkyPalette } from "@/lib/sky";
import {
  playBreakStartSound,
  playFocusStartSound,
  playPauseSound,
  playResumeSound,
  playSessionCompleteSound,
  playStreakDaySound,
  playStoppedEarlySound,
  playWelcomeBackSound,
  unlockAudioAfterInteraction,
} from "@/lib/sound";
import { computeFocusScore, computeStreak, formatFocusDuration } from "@/lib/stats";
import { DISTRACTION_MESSAGES } from "@/lib/messages";
import {
  recordFocusActivity,
  recordFocusLeave,
  resetFocusTracking,
  stopFocusTracking,
} from "@/lib/focus-tracking";
import {
  appendSessions,
  clearExamGoal,
  createSubject,
  deleteSubject,
  detachJoinedGroupSession,
  getExamSnapshot,
  getJoinedGroupSessionSnapshot,
  getSelectedSubjectSnapshot,
  getServerExamSnapshot,
  getServerJoinedGroupSessionSnapshot,
  getServerSelectedSubjectSnapshot,
  getServerSubjectsSnapshot,
  getServerTimerSnapshot,
  getServerToneSnapshot,
  getServerSoundSettingsSnapshot,
  getSubjectsSnapshot,
  getSessionsSnapshot,
  getSoundSettingsSnapshot,
  getToneSnapshot,
  getTimerSnapshot,
  leaveJoinedGroupSession,
  saveExamGoal,
  saveTimerState,
  saveSoundSettings,
  saveTone,
  setSelectedSubjectId,
  subscribeExam,
  subscribeJoinedGroupSession,
  subscribeSelectedSubject,
  subscribeSubjects,
  subscribeTimer,
  subscribeTone,
  subscribeSoundSettings,
  updateSubject,
} from "@/lib/storage";
import {
  getActiveGroupSnapshot,
  getServerActiveGroupSnapshot,
  subscribeActiveGroup,
} from "@/lib/storage";
import { recordGroupSession } from "@/lib/groups";
import {
  advanceTimerIfElapsed,
  buildInterruptedSession,
  clampMinutes,
  computeRemainingMs,
  formatClock,
  getPhaseDurationMs,
} from "@/lib/timer";
import type {
  CustomDurations,
  ExamGoal,
  FocusTone,
  PersistedTimerState,
  StudySession,
  TimerPresetId,
} from "@/lib/types";

const noopSubscribe = () => () => {};
const HOUR_MS = 60 * 60 * 1_000;
const FOCUS_TIME_MILESTONES_MS = [1, 5, 10, 25, 50, 100].map(
  (hours) => hours * HOUR_MS,
);
const SESSION_COUNT_MILESTONES = [5, 10, 25, 50, 100, 250];
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

type AtmosphereEvent = {
  kind: "distraction" | "completion" | "milestone";
  at: number;
};

function crossedMilestone(
  before: number,
  after: number,
  milestones: readonly number[],
): boolean {
  return milestones.some((milestone) => before < milestone && after >= milestone);
}

function formatSessionSummary(session: StudySession): string {
  const score = computeFocusScore(session) ?? 0;
  const distractions = session.distractions ?? 0;
  return `${score}% focused, ${distractions} ${
    distractions === 1 ? "distraction" : "distractions"
  }, ${formatFocusDuration(session.awayMs ?? 0)} away`;
}

export function FocusRoom() {
  const { user } = useAuth();
  const {
    presenceByUserId,
    connection: presenceConnection,
    presenceSynced,
    clockOffsetMs,
  } = useGroupPresence();
  const activeGroupId = useSyncExternalStore(
    subscribeActiveGroup,
    getActiveGroupSnapshot,
    getServerActiveGroupSnapshot,
  );
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const timer = useSyncExternalStore(
    subscribeTimer,
    getTimerSnapshot,
    getServerTimerSnapshot,
  );
  const joinedGroupSession = useSyncExternalStore(
    subscribeJoinedGroupSession,
    getJoinedGroupSessionSnapshot,
    getServerJoinedGroupSessionSnapshot,
  );
  const examGoal = useSyncExternalStore(
    subscribeExam,
    getExamSnapshot,
    getServerExamSnapshot,
  );
  const subjects = useSyncExternalStore(
    subscribeSubjects,
    getSubjectsSnapshot,
    getServerSubjectsSnapshot,
  );
  const storedSelectedSubjectId = useSyncExternalStore(
    subscribeSelectedSubject,
    getSelectedSubjectSnapshot,
    getServerSelectedSubjectSnapshot,
  );

  // `now` stays null until the first client timer callback so prerender/hydration stays deterministic.
  const [now, setNow] = useState<number | null>(null);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);
  const [groupSyncNotice, setGroupSyncNotice] = useState<string | null>(null);
  const [focusReturnMessage, setFocusReturnMessage] = useState<string | null>(
    null,
  );
  const [atmosphereEvent, setAtmosphereEvent] =
    useState<AtmosphereEvent | null>(null);
  const wasAwayRef = useRef(false);
  const lastMessageIndexesRef = useRef<Record<string, number>>({});
  const tone = useSyncExternalStore(
    subscribeTone,
    getToneSnapshot,
    getServerToneSnapshot,
  );
  const soundSettings = useSyncExternalStore(
    subscribeSoundSettings,
    getSoundSettingsSnapshot,
    getServerSoundSettingsSnapshot,
  );
  const toneRef = useRef(tone);
  useEffect(() => {
    toneRef.current = tone;
  }, [tone]);

  useEffect(() => unlockAudioAfterInteraction(), []);

  // Re-sync a joined group session after refresh using the host's shared
  // start time and latest clock offset, or continue our own timer if the host left.
  useEffect(() => {
    if (!hydrated || !joinedGroupSession) return;
    const hostUserId = joinedGroupSession.hostUserId;
    if (!hostUserId) return;
    if (!user || activeGroupId !== joinedGroupSession.groupId) return;
    if (presenceConnection !== "connected" || !presenceSynced) return;

    const hostPresence = presenceByUserId[hostUserId];
    if (
      hostPresence &&
      (hostPresence.status === "focusing" || hostPresence.status === "break") &&
      hostPresence.phaseStartedAt !== null
    ) {
      if (clockOffsetMs === null) return;
      const expectedLocalStartedAt = hostPresence.phaseStartedAt - clockOffsetMs;
      const expectedPhase =
        hostPresence.status === "focusing" ? "focus" : "break";
      const expectedDurationMs = hostPresence.phaseDurationMs;
      const latestTimer = getTimerSnapshot();
      const expectedBreakMinutes =
        typeof hostPresence.breakDurationMs === "number" &&
        Number.isFinite(hostPresence.breakDurationMs)
          ? clampMinutes(Math.round(hostPresence.breakDurationMs / 60_000), 1, 60)
          : latestTimer.customDurations.breakMinutes;

      const needsResync =
        latestTimer.status === "running" &&
        (latestTimer.phase !== expectedPhase ||
          Math.abs((latestTimer.startedAt ?? 0) - expectedLocalStartedAt) > 1000 ||
          latestTimer.durationMs !== expectedDurationMs ||
          latestTimer.customDurations.breakMinutes !== expectedBreakMinutes);

      if (needsResync) {
        const resyncTimerId = window.setTimeout(() => {
          const current = getTimerSnapshot();
          if (current.status !== "running") return;
          saveTimerState({
            ...current,
            presetId: "custom",
            customDurations: {
              ...current.customDurations,
              breakMinutes: expectedBreakMinutes,
            },
            phase: expectedPhase,
            startedAt: expectedLocalStartedAt,
            durationMs: expectedDurationMs,
            remainingMsWhenPaused: null,
            sessionStartedAt:
              expectedPhase === "focus" ? expectedLocalStartedAt : null,
            sessionPlannedMs:
              expectedPhase === "focus" ? expectedDurationMs : null,
          });
        }, 0);
        return () => window.clearTimeout(resyncTimerId);
      }
      return;
    }

    // Host is missing or idle — wait briefly for presence sync, then detach
    // without resetting the user's running timer.
    const detachTimerId = window.setTimeout(() => {
      detachJoinedGroupSession();
      setGroupSyncNotice(
        `${joinedGroupSession.nickname}'s session ended — continuing your own timer.`,
      );
    }, 2500);
    return () => window.clearTimeout(detachTimerId);
  }, [
    hydrated,
    joinedGroupSession,
    user,
    activeGroupId,
    presenceConnection,
    presenceSynced,
    presenceByUserId,
    clockOffsetMs,
  ]);
  // Controls the notes drawer on narrow screens; on lg+ the panel is always visible.
  const [notesOpen, setNotesOpen] = useState(false);

  // Fall back to the first existing subject if none is picked or the stored one was deleted.
  const selectedSubject =
    subjects.find((s) => s.id === storedSelectedSubjectId) ??
    subjects[0] ??
    null;
  const selectedSubjectId = selectedSubject?.id ?? null;

  const activeSessionSubject =
    timer.activeSubjectId !== null
      ? (subjects.find((s) => s.id === timer.activeSubjectId) ?? {
          id: timer.activeSubjectId,
          name: "Deleted subject",
          color: "#94a3b8",
          createdAt: 0,
        })
      : selectedSubject;

  const syncSavedSessionsToGroup = useCallback(
    (sessions: StudySession[]) => {
      if (!user?.id || !activeGroupId) return;
      for (const session of sessions) {
        void recordGroupSession({
          id: session.id,
          group_id: activeGroupId,
          user_id: user.id,
          started_at: new Date(session.startedAt).toISOString(),
          focused_ms: session.actualFocusedMs,
          completed: session.completed,
          distractions: session.distractions ?? null,
          away_ms: session.awayMs ?? null,
        }).then((result) => {
          if (!result.success && result.rejected) {
            setGroupSyncNotice(
              "Session saved locally, but skipped for group stats (rejected as invalid or too old).",
            );
          } else if (!result.success) {
            setGroupSyncNotice(
              "Group stats couldn’t sync. Your session is saved locally.",
            );
          } else if (result.metricsAvailable === false) {
            setGroupSyncNotice(
              "Group focus stats synced. Apply the latest Supabase migration to share distraction details.",
            );
          }
        });
      }
    },
    [user, activeGroupId],
  );

  function chooseReturnMessage(
    messageTone: FocusTone,
    distractions: number,
    awayMs: number,
  ): string | null {
    if (distractions < 1) return null;

    const level = Math.min(distractions, 3) as 1 | 2 | 3;
    const key = `${messageTone}:${level}`;
    const variants = DISTRACTION_MESSAGES[messageTone][level];
    const previousIndex = lastMessageIndexesRef.current[key];
    const availableIndexes = variants
      .map((_, index) => index)
      .filter((index) => index !== previousIndex);
    const selectedIndex =
      availableIndexes[Math.floor(Math.random() * availableIndexes.length)];
    lastMessageIndexesRef.current[key] = selectedIndex;

    return variants[selectedIndex]
      .replace(/\{count\}/g, String(distractions))
      .replace(/\{time\}/g, formatFocusDuration(awayMs));
  }

  useEffect(() => {
    if (focusReturnMessage === null) return;
    const timeoutId = window.setTimeout(
      () => setFocusReturnMessage(null),
      12_000,
    );
    return () => window.clearTimeout(timeoutId);
  }, [focusReturnMessage]);

  useEffect(() => {
    if (atmosphereEvent === null) return;
    const durationMs =
      atmosphereEvent.kind === "distraction"
        ? 6_000
        : atmosphereEvent.kind === "milestone"
          ? 8_000
          : 5_000;
    const eventAt = atmosphereEvent.at;
    const timeoutId = window.setTimeout(() => {
      setAtmosphereEvent((current) =>
        current?.at === eventAt ? null : current,
      );
    }, durationMs);
    return () => window.clearTimeout(timeoutId);
  }, [atmosphereEvent]);

  useEffect(() => {
    if (!hydrated) return;

    function recordSavedNotice(saved: StudySession[]) {
      const last = saved[saved.length - 1];
      if (!last) return;
      const subj = getSubjectsSnapshot().find((s) => s.id === last.subjectId);
      const label = subj?.name ?? "Deleted subject";
      const statusText = last.completed ? "completed" : "stopped";
      setLastSavedNotice(
        `Saved ${label} · ${formatFocusDuration(last.actualFocusedMs)} · ${formatSessionSummary(last)} (${statusText})`,
      );
    }

    function isWindowActive(): boolean {
      return document.visibilityState === "visible" && document.hasFocus();
    }

    function syncFromClock(notifyChime: boolean, treatAsAway = false) {
      const currentNow = Date.now();
      setNow(currentNow);
      const latest = getTimerSnapshot();
      const currentSubjects = getSubjectsSnapshot();
      const storedId = getSelectedSubjectSnapshot();
      const fallbackId =
        currentSubjects.find((s) => s.id === storedId)?.id ??
        currentSubjects[0]?.id ??
        null;

      const { state, switchedPhases, completedSessions } =
        advanceTimerIfElapsed(
          latest,
          currentNow,
          fallbackId,
          isWindowActive() && !treatAsAway,
        );

      if (completedSessions.length > 0) {
        const sessionsBefore = getSessionsSnapshot();
        const streakBefore = computeStreak(
          sessionsBefore,
          currentNow,
        );
        const focusedMsBefore = sessionsBefore.reduce(
          (total, session) => total + session.actualFocusedMs,
          0,
        );
        const completedCountBefore = sessionsBefore.filter(
          (session) => session.completed,
        ).length;
        const saved = appendSessions(completedSessions);
        const sessionsAfter = [...sessionsBefore, ...saved];
        recordSavedNotice(saved);
        syncSavedSessionsToGroup(saved);
        const streakAfter = computeStreak(
          sessionsAfter,
          currentNow,
        );
        const focusedMsAfter =
          focusedMsBefore +
          saved.reduce((total, session) => total + session.actualFocusedMs, 0);
        const completedCountAfter =
          completedCountBefore +
          saved.filter((session) => session.completed).length;
        const milestoneReached =
          crossedMilestone(
            focusedMsBefore,
            focusedMsAfter,
            FOCUS_TIME_MILESTONES_MS,
          ) ||
          crossedMilestone(
            completedCountBefore,
            completedCountAfter,
            SESSION_COUNT_MILESTONES,
          ) ||
          crossedMilestone(
            streakBefore.currentStreak,
            streakAfter.currentStreak,
            STREAK_MILESTONES,
          );
        setAtmosphereEvent({
          kind: milestoneReached ? "milestone" : "completion",
          at: currentNow,
        });
        playSessionCompleteSound();
        if (!streakBefore.hasCompletedToday && streakAfter.hasCompletedToday) {
          playStreakDaySound(450);
        }
      }
      if (switchedPhases > 0) {
        saveTimerState(state);
        if (state.awayStartedAt !== null) wasAwayRef.current = true;
        if (
          notifyChime &&
          state.phase === "focus" &&
          completedSessions.length === 0
        ) {
          playFocusStartSound();
        }
      }
    }

    let pendingActivityAt: number | null = null;
    let activityTimeoutId: number | null = null;

    function flushPendingActivity() {
      if (activityTimeoutId !== null) {
        window.clearTimeout(activityTimeoutId);
        activityTimeoutId = null;
      }
      if (pendingActivityAt === null) return;
      const latest = getTimerSnapshot();
      const next = recordFocusActivity(latest, pendingActivityAt);
      pendingActivityAt = null;
      if (next !== latest) saveTimerState(next);
    }

    function handleReturn() {
      syncFromClock(false, true);
      const latest = getTimerSnapshot();
      const hadAwayInterval =
        wasAwayRef.current || latest.awayStartedAt !== null;
      const next = recordFocusActivity(latest, Date.now());
      if (next !== latest) saveTimerState(next);
      if (hadAwayInterval) {
        wasAwayRef.current = false;
        if (latest.phase === "focus" && latest.status === "running") {
          setAtmosphereEvent({ kind: "distraction", at: Date.now() });
          setFocusReturnMessage(
            chooseReturnMessage(
              toneRef.current,
              next.distractions,
              next.awayMs,
            ),
          );
          void playWelcomeBackSound(toneRef.current, next.distractions);
        }
      }
      syncFromClock(true);
    }

    function handleLeave() {
      flushPendingActivity();
      const latest = getTimerSnapshot();
      const next = recordFocusLeave(latest, Date.now());
      if (next !== latest) {
        wasAwayRef.current = true;
        setFocusReturnMessage(null);
        saveTimerState(next);
      }
      syncFromClock(false, true);
      if (getTimerSnapshot().awayStartedAt !== null) {
        wasAwayRef.current = true;
      }
    }

    function handleUserInput() {
      const currentTimer = getTimerSnapshot();
      if (
        !isWindowActive() ||
        currentTimer.phase !== "focus" ||
        currentTimer.status !== "running"
      ) {
        return;
      }
      if (currentTimer.awayStartedAt !== null) {
        handleReturn();
      }
      pendingActivityAt = Date.now();
      if (activityTimeoutId === null) {
        activityTimeoutId = window.setTimeout(
          flushPendingActivity,
          750,
        );
      }
    }

    // Initial catch-up after mount (deferred out of the synchronous effect body).
    const initialTickId = window.setTimeout(() => syncFromClock(false), 0);

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        handleLeave();
      } else if (isWindowActive()) {
        handleReturn();
      } else {
        syncFromClock(false, true);
      }
    }

    function handleWindowFocus() {
      if (isWindowActive()) handleReturn();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleLeave);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("mousemove", handleUserInput, { passive: true });
    window.addEventListener("mousedown", handleUserInput, { passive: true });
    window.addEventListener("wheel", handleUserInput, { passive: true });
    window.addEventListener("keydown", handleUserInput);
    window.addEventListener("touchstart", handleUserInput, { passive: true });

    const storedTimer = getTimerSnapshot();
    if (storedTimer.awayStartedAt !== null) {
      wasAwayRef.current = true;
      if (isWindowActive()) handleReturn();
    } else if (
      storedTimer.phase === "focus" &&
      storedTimer.status === "running" &&
      !isWindowActive()
    ) {
      handleLeave();
    }

    // Refresh frequently when timer is running, gently every 30s otherwise for countdown/sky.
    const intervalMs = timer.status === "running" ? 250 : 30_000;
    const intervalId = window.setInterval(() => syncFromClock(true), intervalMs);

    return () => {
      flushPendingActivity();
      window.clearTimeout(initialTickId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleLeave);
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("mousemove", handleUserInput);
      window.removeEventListener("mousedown", handleUserInput);
      window.removeEventListener("wheel", handleUserInput);
      window.removeEventListener("keydown", handleUserInput);
      window.removeEventListener("touchstart", handleUserInput);
    };
  }, [hydrated, timer.status, syncSavedSessionsToGroup]);

  const effectiveNow = now ?? 0;
  const remainingMs =
    hydrated && now !== null ? computeRemainingMs(timer, now) : timer.durationMs;

  // Keep the browser tab title informative during active/paused sessions.
  useEffect(() => {
    if (!hydrated) return;
    if (timer.status === "idle") {
      document.title = "Focusroom";
      return;
    }
    const phaseLabel = timer.phase === "focus" ? "Focus" : "Break";
    document.title = `${formatClock(remainingMs)} · ${phaseLabel} — Focusroom`;
  }, [hydrated, timer.status, timer.phase, remainingMs]);

  const countdown = computeExamCountdown(
    hydrated && now !== null ? examGoal : null,
    effectiveNow,
  );
  const skyPalette = computeSkyPalette(countdown.progress);
  const atmosphereMood =
    timer.awayStartedAt !== null || atmosphereEvent?.kind === "distraction"
      ? "distraction"
      : atmosphereEvent?.kind ??
        (timer.status === "running"
          ? timer.phase === "focus"
            ? "focus"
            : "break"
          : "idle");

  function savePartialFocusIfNeeded(currentNow: number) {
    const activeTimer = recordFocusActivity(timer, currentNow);
    const partial = buildInterruptedSession(
      activeTimer,
      currentNow,
      selectedSubjectId,
    );
    if (!partial) return;
    const [saved] = appendSessions([partial]);
    if (!saved) return;
    syncSavedSessionsToGroup([saved]);
    playStoppedEarlySound();
    const subj = subjects.find((s) => s.id === saved.subjectId);
    setLastSavedNotice(
      `Saved ${subj?.name ?? "Deleted subject"} · ${formatFocusDuration(saved.actualFocusedMs)} · ${formatSessionSummary(saved)} (stopped)`,
    );
  }

  function handleStart() {
    if (timer.phase === "focus" && timer.status === "idle" && !selectedSubjectId) {
      return;
    }
    const currentNow = Date.now();
    setNow(currentNow);
    setLastSavedNotice(null);
    setGroupSyncNotice(null);
    setFocusReturnMessage(null);

    const isResuming = timer.status === "paused";
    const trackingState =
      isResuming && timer.phase === "focus"
        ? { ...timer, awayStartedAt: null, lastActivityAt: currentNow }
        : resetFocusTracking(
            timer,
            timer.phase === "focus" ? currentNow : null,
          );
    const fullPhaseMs = getPhaseDurationMs(
      timer.presetId,
      timer.customDurations,
      timer.phase,
    );
    const durationToRun =
      isResuming && timer.remainingMsWhenPaused !== null
        ? Math.max(1000, timer.remainingMsWhenPaused)
        : fullPhaseMs;

    saveTimerState({
      ...trackingState,
      status: "running",
      startedAt: currentNow,
      durationMs: durationToRun,
      remainingMsWhenPaused: null,
      sessionStartedAt: isResuming
        ? (timer.sessionStartedAt ?? currentNow)
        : timer.phase === "focus"
          ? currentNow
          : null,
      sessionPlannedMs: isResuming
        ? (timer.sessionPlannedMs ?? fullPhaseMs)
        : timer.phase === "focus"
          ? fullPhaseMs
          : null,
      accumulatedFocusMs: isResuming ? timer.accumulatedFocusMs : 0,
      activeSubjectId: isResuming
        ? timer.activeSubjectId
        : timer.phase === "focus"
          ? selectedSubjectId
          : null,
    });
    if (isResuming) {
      playResumeSound();
    } else if (timer.phase === "focus") {
      playFocusStartSound();
    } else {
      playBreakStartSound();
    }
  }

  function handlePause() {
    const currentNow = Date.now();
    setNow(currentNow);
    const activeTimer = recordFocusActivity(timer, currentNow);
    const stoppedTimer = stopFocusTracking(activeTimer, currentNow);
    const remaining = computeRemainingMs(timer, currentNow);
    const elapsedSegment =
      timer.startedAt !== null
        ? Math.max(0, Math.min(timer.durationMs, currentNow - timer.startedAt))
        : 0;

    saveTimerState({
      ...stoppedTimer,
      status: "paused",
      startedAt: null,
      remainingMsWhenPaused: remaining,
      accumulatedFocusMs:
        timer.phase === "focus"
          ? timer.accumulatedFocusMs + elapsedSegment
          : 0,
    });
    playPauseSound();
  }

  function handleReset() {
    const currentNow = Date.now();
    setNow(currentNow);
    setFocusReturnMessage(null);
    savePartialFocusIfNeeded(currentNow);

    const freshDuration = getPhaseDurationMs(
      timer.presetId,
      timer.customDurations,
      timer.phase,
    );
    saveTimerState({
      ...resetFocusTracking(timer),
      status: "idle",
      startedAt: null,
      durationMs: freshDuration,
      remainingMsWhenPaused: null,
      sessionStartedAt: null,
      sessionPlannedMs: null,
      accumulatedFocusMs: 0,
      activeSubjectId: null,
    });
  }

  function handleSwitchPhase() {
    const currentNow = Date.now();
    setNow(currentNow);
    savePartialFocusIfNeeded(currentNow);

    const nextPhase = timer.phase === "focus" ? "break" : "focus";
    const freshDuration = getPhaseDurationMs(
      timer.presetId,
      timer.customDurations,
      nextPhase,
    );
    saveTimerState({
      ...resetFocusTracking(timer),
      phase: nextPhase,
      status: "idle",
      startedAt: null,
      durationMs: freshDuration,
      remainingMsWhenPaused: null,
      sessionStartedAt: null,
      sessionPlannedMs: null,
      accumulatedFocusMs: 0,
      activeSubjectId: null,
    });
  }

  function handleSelectPreset(presetId: TimerPresetId) {
    const currentNow = Date.now();
    setNow(currentNow);
    savePartialFocusIfNeeded(currentNow);

    const freshDuration = getPhaseDurationMs(
      presetId,
      timer.customDurations,
      "focus",
    );
    saveTimerState({
      ...resetFocusTracking(timer),
      presetId,
      phase: "focus",
      status: "idle",
      startedAt: null,
      durationMs: freshDuration,
      remainingMsWhenPaused: null,
      sessionStartedAt: null,
      sessionPlannedMs: null,
      accumulatedFocusMs: 0,
      activeSubjectId: null,
    });
  }

  function handleUpdateCustom(custom: CustomDurations) {
    const sanitized: CustomDurations = {
      focusMinutes: clampMinutes(custom.focusMinutes, 1, 180),
      breakMinutes: clampMinutes(custom.breakMinutes, 1, 60),
    };
    const isIdleCustom = timer.status === "idle" && timer.presetId === "custom";
    const freshDuration = isIdleCustom
      ? getPhaseDurationMs("custom", sanitized, timer.phase)
      : timer.durationMs;

    const next: PersistedTimerState = {
      ...timer,
      customDurations: sanitized,
      durationMs: freshDuration,
    };
    saveTimerState(next);
  }

  function handleSaveGoal(goal: ExamGoal) {
    setNow(Date.now());
    saveExamGoal(goal);
  }

  function handleClearGoal() {
    clearExamGoal();
  }

  return (
    <>
      <SkyBackground palette={skyPalette} mood={atmosphereMood} />

      <main className="app-page-main relative flex min-h-screen flex-col px-4 py-3 sm:px-6 sm:py-4">
        {/* ── Header ── */}
        <header className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-indigo-300 shadow-[0_0_12px_rgba(165,180,252,0.8)]"
            />
            <h1 className="text-lg font-semibold tracking-tight text-white">
              FocusRoom
            </h1>
          </div>

          <nav aria-label="Primary navigation" className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {/* Notes toggle — only visible on narrow screens; lg panel is always shown */}
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:bg-white/18 lg:hidden"
              aria-label="Open notes panel"
            >
              Notes
            </button>
            <Link
              href="/stats"
              className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:bg-white/18"
            >
              Stats
            </Link>
            <Link
              href="/groups"
              className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:bg-white/18"
            >
              Groups
            </Link>
            <AccountMenu />
          </nav>
        </header>

        {/*
         * ── Split layout ──
         * lg+: timer stack on the left, exam countdown and notes on the right.
         * sm/md: single column; notes are in a slide-in drawer.
         */}
        <div className="mt-4 flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6 xl:grid-cols-[1fr_440px]">

          {/* ── Left column: timer stack ── */}
          <div className="flex flex-col items-center gap-3">
            <PresetSelector
              presetId={timer.presetId}
              customDurations={timer.customDurations}
              status={timer.status}
              onSelectPreset={handleSelectPreset}
              onUpdateCustom={handleUpdateCustom}
            />

            <SubjectSelector
              subjects={hydrated ? subjects : []}
              selectedSubjectId={hydrated ? selectedSubjectId : null}
              phase={timer.phase}
              status={timer.status}
              onSelectSubject={(id) => setSelectedSubjectId(id)}
              onCreateSubject={(name, color) => createSubject(name, color)}
              onUpdateSubject={(id, patch) => updateSubject(id, patch)}
              onDeleteSubject={(id) => deleteSubject(id)}
            />

            <FocusTimer
              timer={timer}
              remainingMs={remainingMs}
              now={effectiveNow}
              selectedSubject={hydrated ? activeSessionSubject : null}
              tone={tone}
              soundSettings={soundSettings}
              canStartFocus={hydrated && selectedSubjectId !== null}
              onToneChange={saveTone}
              onSoundSettingsChange={saveSoundSettings}
              onStart={handleStart}
              onPause={handlePause}
              onReset={handleReset}
              onSwitchPhase={handleSwitchPhase}
            />

            {joinedGroupSession && (
              <p
                role="status"
                className="flex items-center gap-3 rounded-full border border-indigo-200/20 bg-slate-950/60 px-4 py-2 text-xs text-indigo-100 backdrop-blur-md"
              >
                Studying with {joinedGroupSession.nickname}
                <button
                  type="button"
                  onClick={leaveJoinedGroupSession}
                  className="font-medium text-white underline underline-offset-4"
                >
                  Leave
                </button>
              </p>
            )}

            {lastSavedNotice && (
              <p
                role="status"
                className="rounded-full border border-white/12 bg-slate-950/60 px-4 py-1.5 text-xs text-slate-200 backdrop-blur-md"
              >
                {lastSavedNotice}
              </p>
            )}

            {groupSyncNotice && (
              <p
                role="status"
                className="rounded-full border border-amber-200/15 bg-slate-950/60 px-4 py-1.5 text-xs text-amber-100 backdrop-blur-md"
              >
                {groupSyncNotice}
              </p>
            )}

            {focusReturnMessage !== null && (
              <div role="status" className="focus-return-message">
                <p>{focusReturnMessage}</p>
                <button
                  type="button"
                  className="focus-return-dismiss"
                  aria-label="Dismiss distraction message"
                  onClick={() => setFocusReturnMessage(null)}
                >
                  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                    <path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )}

            <footer className="mt-4 text-center text-xs text-slate-300/60">
              Timer stays accurate in background tabs via timestamps.
            </footer>
          </div>

          {/* ── Right column / drawer: notes panel ── */}
          <div className="contents lg:flex lg:flex-col lg:gap-4">
            <ExamCountdown
              goal={hydrated ? examGoal : null}
              countdown={countdown}
              onSaveGoal={handleSaveGoal}
              onClearGoal={handleClearGoal}
            />
            <NotesPanel
              subjectId={hydrated ? selectedSubjectId : null}
              subjectName={selectedSubject?.name ?? "No subject"}
              subjectColor={selectedSubject?.color ?? "#94a3b8"}
              isOpen={notesOpen}
              onClose={() => setNotesOpen(false)}
            />
          </div>
        </div>
      </main>
    </>
  );
}
