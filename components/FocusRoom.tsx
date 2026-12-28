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
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/components/AuthProvider";
import { DailyGoalRing } from "@/components/DailyGoalRing";
import { BreakFlashcards } from "@/components/BreakFlashcards";
import { ExamCountdown } from "@/components/ExamCountdown";
import {
  FocusCompletionDialog,
  type IntentionResult,
} from "@/components/FocusCompletionDialog";
import { FocusTimer } from "@/components/FocusTimer";
import {
  MusicDock,
  type MusicDockHandle,
} from "@/components/MusicDock";
import { SessionShareDialog } from "@/components/SessionShareDialog";
import { useGroupPresence } from "@/components/GroupPresenceProvider";
import { NotesPanel } from "@/components/NotesPanel";
import { PresetSelector } from "@/components/PresetSelector";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { SkyBackground } from "@/components/SkyBackground";
import { SubjectSelector } from "@/components/SubjectSelector";
import { PlannerHomeCard } from "@/components/planner/PlannerHomeCard";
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
import {
  computeDailyGoalProgress,
  computeFocusScore,
  computeStreak,
  formatFocusDuration,
} from "@/lib/stats";
import { DISTRACTION_MESSAGES } from "@/lib/messages";
import {
  recordFocusActivity,
  recordFocusLeave,
  resetFocusTracking,
  stopFocusTracking,
} from "@/lib/focus-tracking";
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock";
import { useStudyTheme } from "@/hooks/useStudyTheme";
import { ThemePicker } from "@/components/ThemePicker";
import {
  appendSessions,
  clearExamGoal,
  createSubject,
  deleteSubject,
  detachJoinedGroupSession,
  ensureDefaultSubject,
  getDailyGoalMinutesSnapshot,
  getExamSnapshot,
  getJoinedGroupSessionSnapshot,
  getMutedMembersSnapshot,
  getSelectedSubjectSnapshot,
  getServerExamSnapshot,
  getServerDailyGoalMinutesSnapshot,
  getServerJoinedGroupSessionSnapshot,
  getServerMutedMembersSnapshot,
  getServerSelectedSubjectSnapshot,
  getServerSubjectsSnapshot,
  getServerTimerSnapshot,
  getServerToneSnapshot,
  getServerSoundSettingsSnapshot,
  getServerStrictModeSnapshot,
  getServerSessionsSnapshot,
  getSubjectsSnapshot,
  getSessionsSnapshot,
  getSoundSettingsSnapshot,
  getStrictModeSnapshot,
  getServerWakeLockSettingSnapshot,
  getWakeLockSettingSnapshot,
  getToneSnapshot,
  getTimerSnapshot,
  setActiveGroupId,
  leaveJoinedGroupSession,
  saveExamGoal,
  saveDailyGoalMinutes,
  saveWakeLockSetting,
  saveTimerState,
  saveSoundSettings,
  saveStrictModeSettings,
  saveTone,
  setSelectedSubjectId,
  subscribeExam,
  subscribeDailyGoal,
  subscribeJoinedGroupSession,
  subscribeMutedMembers,
  subscribeSelectedSubject,
  subscribeSubjects,
  subscribeTimer,
  subscribeTone,
  subscribeSoundSettings,
  subscribeStrictMode,
  subscribeWakeLockSetting,
  subscribeSessions,
  updateSubject,
  updateStudySession,
} from "@/lib/storage";
import {
  getActiveGroupSnapshot,
  getServerActiveGroupSnapshot,
  subscribeActiveGroup,
} from "@/lib/storage";
import {
  groupErrorMessage,
  listStudyGroups,
  recordGroupSession,
} from "@/lib/groups";
import {
  advanceTimerIfElapsed,
  buildInterruptedSession,
  clampMinutes,
  computeActualFocusedMs,
  computeRemainingMs,
  formatClock,
  getPhaseDurationMs,
} from "@/lib/timer";
import {
  computeSessionFocusOutcome,
  getFocusTrackingMetrics,
  getIdleThresholdMs,
} from "@/lib/focus-tracking";
import type {
  CustomDurations,
  ExamGoal,
  FocusTone,
  PersistedTimerState,
  StudySession,
  TimerPhase,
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

function showHiddenPhaseNotification(nextPhase: TimerPhase) {
  if (
    document.visibilityState !== "hidden" ||
    typeof Notification === "undefined" ||
    Notification.permission !== "granted"
  ) return;

  const title = nextPhase === "break" ? "Focus session complete" : "Break is over";
  const options: NotificationOptions = {
    body: nextPhase === "break" ? "You made it through a focus session. Take a breather." : "Your break has ended. Your focus timer is ready.",
    icon: "/icons/192",
    tag: "focusroom-timer-phase",
  };
  const fallback = () => {
    try { new Notification(title, options); } catch { /* Notifications are optional across browsers. */ }
  };

  if ("serviceWorker" in navigator) {
    void navigator.serviceWorker.getRegistration("/").then((registration) => {
      if (registration) return registration.showNotification(title, options);
      fallback();
    }).catch(fallback);
  } else {
    fallback();
  }
}

interface ShortcutActions {
  timerStatus: PersistedTimerState["status"];
  start: () => void;
  pause: () => void;
  reset: () => void;
  switchPhase: () => void;
  toggleZen: () => void;
}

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
  const idlePart =
    (session.idleMs ?? 0) > 0
      ? `, ${formatFocusDuration(session.idleMs ?? 0)} without input`
      : "";
  const strictTag = session.strictMode ? " · Strict" : "";
  const readingTag = session.mode === "reading" ? " · reading" : "";
  return `${score}% focused, ${distractions} ${
    distractions === 1 ? "distraction" : "distractions"
  }, ${formatFocusDuration(session.awayMs ?? 0)} away${idlePart}${strictTag}${readingTag}`;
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
  const mutedMemberIds = useSyncExternalStore(
    subscribeMutedMembers,
    getMutedMembersSnapshot,
    getServerMutedMembersSnapshot,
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
  const sessions = useSyncExternalStore(
    subscribeSessions,
    getSessionsSnapshot,
    getServerSessionsSnapshot,
  );
  const dailyGoalMinutes = useSyncExternalStore(
    subscribeDailyGoal,
    getDailyGoalMinutesSnapshot,
    getServerDailyGoalMinutesSnapshot,
  );
  const keepScreenAwake = useSyncExternalStore(
    subscribeWakeLockSetting,
    getWakeLockSettingSnapshot,
    getServerWakeLockSettingSnapshot,
  );

  // `now` stays null until the first client timer callback so prerender/hydration stays deterministic.
  const [now, setNow] = useState<number | null>(null);
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);
  const [shareSession, setShareSession] = useState<{ session: StudySession; streakDays: number } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [groupSyncNotice, setGroupSyncNotice] = useState<string | null>(null);
  const [focusReturnMessage, setFocusReturnMessage] = useState<string | null>(
    null,
  );
  const [intentionDraft, setIntentionDraft] = useState("");
  const [pendingIntentionSessions, setPendingIntentionSessions] = useState<
    StudySession[]
  >([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [musicHint, setMusicHint] = useState<string | null>(null);
  const [zenMode, setZenMode] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zenNotice, setZenNotice] = useState<string | null>(null);
  const shortcutActionsRef = useRef<ShortcutActions | null>(null);
  const restoredIntentionsRef = useRef(false);
  const zenExitButtonRef = useRef<HTMLButtonElement>(null);
  const zenReturnFocusRef = useRef<HTMLElement | null>(null);
  const musicPlayerRef = useRef<MusicDockHandle>(null);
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
  const strictMode = useSyncExternalStore(
    subscribeStrictMode,
    getStrictModeSnapshot,
    getServerStrictModeSnapshot,
  );
  const strictModeRef = useRef(strictMode);
  useEffect(() => {
    strictModeRef.current = strictMode;
  }, [strictMode]);
  const studyTheme = useStudyTheme();
  const toneRef = useRef(tone);
  useEffect(() => {
    toneRef.current = tone;
  }, [tone]);

  useEffect(() => unlockAudioAfterInteraction(), []);

  useEffect(() => {
    if (hydrated) ensureDefaultSubject();
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || restoredIntentionsRef.current) return;
    restoredIntentionsRef.current = true;
    setPendingIntentionSessions(
      getSessionsSnapshot().filter(
        (session) =>
          session.completed &&
          session.intention?.trim() &&
          !session.intentionResult,
      ),
    );
  }, [hydrated]);

  useScreenWakeLock(
    keepScreenAwake,
    hydrated && timer.status === "running" && timer.phase === "focus",
  );

  useEffect(() => {
    function syncFullscreenState() {
      setIsFullscreen(document.fullscreenElement !== null);
    }
    document.addEventListener("fullscreenchange", syncFullscreenState);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreenState);
  }, []);

  useEffect(() => {
    const wideScreen = window.matchMedia("(min-width: 64rem)");
    function syncNotesVisibility() {
      setNotesOpen(wideScreen.matches);
    }
    syncNotesVisibility();
    wideScreen.addEventListener("change", syncNotesVisibility);
    return () =>
      wideScreen.removeEventListener("change", syncNotesVisibility);
  }, []);

  useEffect(() => {
    if (zenMode) {
      zenExitButtonRef.current?.focus();
    } else {
      zenReturnFocusRef.current?.focus();
      zenReturnFocusRef.current = null;
    }
  }, [zenMode]);

  useEffect(() => {
    if (zenMode) document.documentElement.dataset.zenMode = "true";
    else delete document.documentElement.dataset.zenMode;
    return () => {
      delete document.documentElement.dataset.zenMode;
    };
  }, [zenMode]);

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
          started_at: new Date(session.startedAt).toISOString(),
          focused_ms: session.actualFocusedMs,
          completed: session.completed,
        }).then(async (result) => {
          if (result.success) return;

          if (result.permissionDenied) {
            try {
              const groups = await listStudyGroups();
              if (!groups.some((group) => group.id === activeGroupId)) {
                if (getActiveGroupSnapshot() === activeGroupId) {
                  setActiveGroupId(null);
                }
                setGroupSyncNotice("You're no longer in that group.");
                return;
              }
            } catch (membershipError: unknown) {
              setGroupSyncNotice(
                `Group stats couldn't sync: ${result.error ?? "The server rejected the request."} Membership couldn't be checked: ${groupErrorMessage(membershipError)}`,
              );
              return;
            }
          }

          setGroupSyncNotice(
            `Group stats couldn't sync: ${result.error ?? "The server returned no error message."}`,
          );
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
      if (!last.completed) setShareSession(null);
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
          strictModeRef.current,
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
        const sessionsToRate = saved.filter(
          (session) => session.completed && session.intention?.trim(),
        );
        if (sessionsToRate.length > 0) {
          setPendingIntentionSessions((current) => [
            ...current,
            ...sessionsToRate,
          ]);
        }
        const streakAfter = computeStreak(
          sessionsAfter,
          currentNow,
        );
        const latestCompleted = [...saved].reverse().find((session) => session.completed);
        if (latestCompleted) {
          setShareSession({ session: latestCompleted, streakDays: streakAfter.currentStreak });
        }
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
        if (document.visibilityState === "hidden") {
          showHiddenPhaseNotification(state.phase);
        }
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
      const next = recordFocusActivity(
        latest,
        pendingActivityAt,
        getIdleThresholdMs(strictModeRef.current),
      );
      pendingActivityAt = null;
      if (next !== latest) saveTimerState(next);
    }

    function handleReturn() {
      syncFromClock(false, true);
      const latest = getTimerSnapshot();
      const hadAwayInterval =
        wasAwayRef.current || latest.awayStartedAt !== null;
      const next = recordFocusActivity(
        latest,
        Date.now(),
        getIdleThresholdMs(strictModeRef.current),
      );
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
      const next = recordFocusLeave(
        latest,
        Date.now(),
        getIdleThresholdMs(strictModeRef.current),
      );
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
  const idleThresholdMs = getIdleThresholdMs(strictMode);
  const activeTracking =
    timer.phase === "focus" && timer.status !== "idle"
      ? getFocusTrackingMetrics(timer, effectiveNow, idleThresholdMs)
      : null;
  const activeFocusMs =
    timer.phase === "focus" && timer.status !== "idle" && activeTracking
      ? computeSessionFocusOutcome(
          computeActualFocusedMs(timer, effectiveNow),
          activeTracking,
          strictMode.enabled,
        ).actualFocusedMs
      : 0;
  const dailyGoalProgress = computeDailyGoalProgress(
    hydrated ? sessions : [],
    effectiveNow,
    dailyGoalMinutes,
    activeFocusMs,
  );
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
    const activeTimer = recordFocusActivity(
      timer,
      currentNow,
      getIdleThresholdMs(strictMode),
    );
    const partial = buildInterruptedSession(
      activeTimer,
      currentNow,
      selectedSubjectId,
      strictMode,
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
    if (timer.phase === "focus") {
      musicPlayerRef.current?.startFromTimer();
    }
    const currentNow = Date.now();
    setNow(currentNow);
    setLastSavedNotice(null);
    setShareSession(null);
    setShareOpen(false);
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
      sessionIntention: isResuming
        ? timer.sessionIntention
        : timer.phase === "focus" && intentionDraft.trim()
          ? intentionDraft.trim().slice(0, 80)
          : undefined,
    });
    if (!isResuming && timer.phase === "focus") setIntentionDraft("");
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
      sessionIntention: undefined,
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
      sessionIntention: undefined,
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
      sessionIntention: undefined,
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

  function handleIntentionResult(result: IntentionResult) {
    const session = pendingIntentionSessions[0];
    if (!session) return;
    updateStudySession(session.id, { intentionResult: result });
    setPendingIntentionSessions((current) =>
      current.filter((item) => item.id !== session.id),
    );
  }

  async function handleToggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
      setZenNotice(null);
    } catch {
      setZenNotice("Fullscreen could not be changed in this browser.");
    }
  }

  function handleExitZen() {
    setZenMode(false);
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {
        setZenNotice("Fullscreen could not be closed.");
      });
    }
  }

  function handleEnterZen() {
    zenReturnFocusRef.current =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    setZenNotice(null);
    setZenMode(true);
  }

  function handleToggleZen() {
    if (zenMode) handleExitZen();
    else handleEnterZen();
  }

  function handleToggleMusic() {
    if (musicOpen) {
      musicPlayerRef.current?.pauseForClose();
      setMusicOpen(false);
      setMusicHint(null);
      return;
    }
    musicPlayerRef.current?.openDuringFocus();
    setMusicOpen(true);
    setMusicHint(null);
  }

  function handleDailyGoalChange(minutes: number) {
    saveDailyGoalMinutes(minutes);
  }

  function handleWakeLockSettingChange(enabled: boolean) {
    saveWakeLockSetting(enabled);
  }

  useEffect(() => {
    shortcutActionsRef.current = {
      timerStatus: timer.status,
      start: handleStart,
      pause: handlePause,
      reset: handleReset,
      switchPhase: handleSwitchPhase,
      toggleZen: handleToggleZen,
    };
  });

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(
          "input, textarea, select, [contenteditable='true'], [role='textbox'], [role='dialog'], a",
        )
      ) {
        return;
      }

      const isSpace = event.code === "Space" || event.key === " ";
      if (
        isSpace &&
        target instanceof HTMLElement &&
        target.closest("button, [role='button']")
      ) {
        return;
      }

      if (event.key === "Escape") {
        setShortcutsOpen(false);
        return;
      }

      const actions = shortcutActionsRef.current;
      if (!actions) return;
      const key = event.key.toLowerCase();
      if (isSpace) {
        event.preventDefault();
        if (actions.timerStatus === "running") actions.pause();
        else actions.start();
      } else if (key === "r") {
        event.preventDefault();
        actions.reset();
      } else if (key === "b") {
        event.preventDefault();
        actions.switchPhase();
      } else if (key === "m") {
        event.preventDefault();
        const current = getSoundSettingsSnapshot();
        saveSoundSettings({ ...current, muted: !current.muted });
      } else if (key === "n") {
        event.preventDefault();
        setNotesOpen((open) => !open);
      } else if (key === "z") {
        event.preventDefault();
        actions.toggleZen();
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function handleSaveGoal(goal: ExamGoal) {
    setNow(Date.now());
    saveExamGoal(goal);
  }

  function handleClearGoal() {
    clearExamGoal();
  }

  return (
    <>
      <SkyBackground
        palette={skyPalette}
        mood={atmosphereMood}
        theme={studyTheme.theme}
      />

      <main
        data-study-theme={studyTheme.theme}
        className={
          zenMode
            ? "app-page-main relative flex min-h-screen items-center justify-center px-4 py-8"
            : "app-page-main home-focus-experience relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-4 sm:px-6 sm:py-6"
        }
      >
        {!zenMode && (
          <header className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
            <Link
              href="#focus-room"
              className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300"
              aria-label="Focusroom home"
            >
              <BrandLogo className="h-auto w-8 shrink-0" />
              <span className="text-sm font-medium tracking-tight text-white">
                FocusRoom<span className="text-emerald-300">.</span>
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="home-primary-nav order-3 flex w-full items-center justify-center sm:w-auto lg:order-none"
            >
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.025] p-1">
                <a
                  href="#focus-room"
                  aria-current="location"
                  className="rounded-md bg-emerald-300/14 px-3 py-1.5 text-[13px] font-medium text-emerald-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  Focus
                </a>
                <Link
                  href="/planner"
                  className="rounded-md px-3 py-1.5 text-[13px] font-medium text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  Planner
                </Link>
                <Link
                  href="/stats"
                  className="rounded-md px-3 py-1.5 text-[13px] font-medium text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  Stats
                </Link>
                <Link
                  href="/groups"
                  className="rounded-md px-3 py-1.5 text-[13px] font-medium text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  Groups
                </Link>
              </div>
            </nav>

            <div className="home-header-utilities ml-auto flex items-center gap-1.5 sm:gap-2 lg:ml-0">
              <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.02] p-0.5">
                <button
                  type="button"
                  onClick={() => setNotesOpen((open) => !open)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 ${
                    notesOpen
                      ? "bg-emerald-300/14 text-emerald-100"
                      : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                  }`}
                  aria-label={notesOpen ? "Close notes panel" : "Open notes panel"}
                  aria-pressed={notesOpen}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${notesOpen ? "bg-emerald-300" : "bg-white/20"}`}
                  />
                  Notes
                </button>
                <button
                  type="button"
                  onClick={handleToggleMusic}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 ${
                    musicOpen
                      ? "bg-emerald-300/14 text-emerald-100"
                      : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                  }`}
                  aria-expanded={musicOpen}
                  aria-controls="focusroom-music-dock"
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${musicOpen ? "bg-emerald-300" : "bg-white/20"}`}
                  />
                  Music
                </button>
                <button
                  type="button"
                  onClick={handleEnterZen}
                  className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  Zen
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-xs font-medium text-slate-400 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                ?
              </button>
              <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-white/10 sm:inline-block" />
              <AccountMenu />
            </div>
          </header>
        )}

        <div
          className={
            zenMode
              ? "flex w-full flex-1 items-center justify-center"
              : "mt-6 flex flex-1 flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)] lg:items-start lg:gap-12 xl:mt-10 xl:gap-16"
          }
        >
          <div id="focus-room" className="home-focus-stage flex flex-col items-center gap-4">
            <div className="home-focus-index" aria-hidden="true">
              <span>01</span><span>Focus session</span><i />
            </div>
            <FocusTimer
              timer={timer}
              remainingMs={remainingMs}
              now={effectiveNow}
              selectedSubject={hydrated ? activeSessionSubject : null}
              intentionDraft={intentionDraft}
              strictMode={strictMode}
              keepScreenAwake={keepScreenAwake}
              tone={tone}
              soundSettings={soundSettings}
              canStartFocus={hydrated && selectedSubjectId !== null}
              onToneChange={saveTone}
              onIntentionChange={setIntentionDraft}
              onStrictModeChange={saveStrictModeSettings}
              onKeepScreenAwakeChange={handleWakeLockSettingChange}
              onSoundSettingsChange={saveSoundSettings}
              onStart={handleStart}
              onPause={handlePause}
              onReset={handleReset}
              onSwitchPhase={handleSwitchPhase}
            />

            {musicHint && (
              <p
                role="status"
                className="max-w-md rounded-xl border border-amber-200/15 bg-slate-950/75 px-4 py-2 text-center type-caption text-amber-100"
              >
                {musicHint}
              </p>
            )}

            {!zenMode && (
              <div className="home-session-setup mt-1 flex w-full max-w-md flex-col gap-4 border-t border-white/10 pt-4">
                <div className="home-focus-index" aria-hidden="true">
                  <span>02</span><span>Session setup</span><i />
                </div>
                <PresetSelector
                  presetId={timer.presetId}
                  customDurations={timer.customDurations}
                  status={timer.status}
                  onSelectPreset={handleSelectPreset}
                  onUpdateCustom={handleUpdateCustom}
                />

                <ThemePicker
                  sessions={studyTheme.sessions}
                  selectedTheme={studyTheme.theme}
                  onSelect={studyTheme.selectTheme}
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
              </div>
            )}

            {hydrated && timer.phase === "break" && timer.status !== "idle" && (
              <BreakFlashcards subjectId={selectedSubjectId} subjectName={selectedSubject?.name ?? "Current subject"} breakStartedAt={timer.startedAt} />
            )}

            {!zenMode && hydrated && (
              <DailyGoalRing
                progress={dailyGoalProgress}
                goalMinutes={dailyGoalMinutes}
                onGoalChange={handleDailyGoalChange}
                variant="inline"
              />
            )}

            {zenMode && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMusic}
                  aria-expanded={musicOpen}
                  aria-controls="focusroom-music-dock"
                  className="rounded-full border border-white/15 bg-slate-950/60 px-3 py-1.5 type-caption text-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  Music
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="rounded-full border border-white/15 bg-slate-950/60 px-3 py-1.5 type-caption text-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                </button>
                <button
                  ref={zenExitButtonRef}
                  type="button"
                  onClick={handleExitZen}
                  aria-label="Exit zen mode"
                  className="rounded-full border border-white/15 bg-slate-950/60 px-3 py-1.5 type-caption text-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  Exit zen
                </button>
              </div>
            )}
            {zenMode && zenNotice && (
              <p role="status" className="type-caption text-amber-100">
                {zenNotice}
              </p>
            )}

            {!zenMode &&
              joinedGroupSession &&
              !(
                joinedGroupSession.hostUserId &&
                mutedMemberIds.includes(joinedGroupSession.hostUserId)
              ) && (
              <p
                role="status"
                className="flex items-center gap-3 rounded-full border border-indigo-200/20 bg-slate-950/60 px-4 py-2 type-caption text-indigo-100 backdrop-blur-md"
              >
                Studying with {joinedGroupSession.nickname}
                <button
                  type="button"
                  onClick={leaveJoinedGroupSession}
                  className=" text-white underline underline-offset-4"
                >
                  Leave
                </button>
              </p>
            )}

            {!zenMode && lastSavedNotice && (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/12 bg-slate-950/60 px-4 py-2 type-caption text-slate-200 backdrop-blur-md">
                <p role="status">{lastSavedNotice}</p>
                {shareSession && <button type="button" onClick={() => setShareOpen(true)} className="rounded-full border border-indigo-200/20 bg-indigo-300/15 px-3 py-1.5  text-indigo-100 hover:bg-indigo-300/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-200">Share session</button>}
              </div>
            )}

            {!zenMode && groupSyncNotice && (
              <p
                role="status"
                className="rounded-full border border-amber-200/15 bg-slate-950/60 px-4 py-1.5 type-caption text-amber-100 backdrop-blur-md"
              >
                {groupSyncNotice}
              </p>
            )}

            {!zenMode && focusReturnMessage !== null && (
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

            {!zenMode && (
              <footer className="mt-4 text-center type-caption text-slate-300/60">
                Timer stays accurate in background tabs via timestamps.
              </footer>
            )}
          </div>

          {!zenMode && (
            <div className="home-support-list contents lg:flex lg:flex-col lg:gap-7">
              <div className="home-focus-index home-support-index" aria-hidden="true">
                <span>03</span><span>Study tools</span><i />
              </div>
              <div className="home-indexed-tool" data-index="01">
                <PlannerHomeCard />
              </div>
              <div className="home-indexed-tool" data-index="02">
                <ExamCountdown
                  goal={hydrated ? examGoal : null}
                  countdown={countdown}
                  onSaveGoal={handleSaveGoal}
                  onClearGoal={handleClearGoal}
                />
              </div>
              <NotesPanel
                subjectId={hydrated ? selectedSubjectId : null}
                subjectName={selectedSubject?.name ?? "No subject"}
                subjectColor={selectedSubject?.color ?? "#94a3b8"}
                isOpen={notesOpen}
                onClose={() => setNotesOpen(false)}
              />
            </div>
          )}
        </div>
      </main>
      <MusicDock
        ref={musicPlayerRef}
        isOpen={musicOpen}
        isFocusRunning={timer.status === "running" && timer.phase === "focus"}
        soundSettings={soundSettings}
        theme={studyTheme.theme}
        onHintChange={setMusicHint}
        onClose={() => setMusicOpen(false)}
      />
      {shortcutsOpen && (
        <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />
      )}
      {pendingIntentionSessions[0] && (
        <FocusCompletionDialog
          intention={pendingIntentionSessions[0].intention ?? ""}
          onChoose={handleIntentionResult}
        />
      )}
      {shareOpen && shareSession && (
        <SessionShareDialog
          session={shareSession.session}
          streakDays={shareSession.streakDays}
          subjectName={getSubjectsSnapshot().find((subject) => subject.id === shareSession.session.subjectId)?.name ?? null}
          onClose={() => setShareOpen(false)}
        />
      )}
    </>
  );
}
