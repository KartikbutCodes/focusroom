"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ExamCountdown } from "@/components/ExamCountdown";
import { FocusTimer } from "@/components/FocusTimer";
import { NotesPanel } from "@/components/NotesPanel";
import { PresetSelector } from "@/components/PresetSelector";
import { SkyBackground } from "@/components/SkyBackground";
import { SubjectSelector } from "@/components/SubjectSelector";
import { computeExamCountdown, computeSkyPalette } from "@/lib/sky";
import { playPhaseChime } from "@/lib/sound";
import { formatFocusDuration } from "@/lib/stats";
import {
  appendSessions,
  clearExamGoal,
  createSubject,
  deleteSubject,
  getExamSnapshot,
  getSelectedSubjectSnapshot,
  getServerExamSnapshot,
  getServerSelectedSubjectSnapshot,
  getServerSubjectsSnapshot,
  getServerTimerSnapshot,
  getSubjectsSnapshot,
  getTimerSnapshot,
  saveExamGoal,
  saveTimerState,
  setSelectedSubjectId,
  subscribeExam,
  subscribeSelectedSubject,
  subscribeSubjects,
  subscribeTimer,
  updateSubject,
} from "@/lib/storage";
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
  PersistedTimerState,
  StudySession,
  TimerPresetId,
} from "@/lib/types";

const noopSubscribe = () => () => {};

export function FocusRoom() {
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

  useEffect(() => {
    if (!hydrated) return;

    function recordSavedNotice(saved: StudySession[]) {
      const last = saved[saved.length - 1];
      if (!last) return;
      const subj = getSubjectsSnapshot().find((s) => s.id === last.subjectId);
      const label = subj?.name ?? "Deleted subject";
      const statusText = last.completed ? "completed" : "stopped";
      setLastSavedNotice(
        `Saved ${label} · ${formatFocusDuration(last.actualFocusedMs)} (${statusText})`,
      );
    }

    function syncFromClock(notifyChime: boolean) {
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
        advanceTimerIfElapsed(latest, currentNow, fallbackId);

      if (completedSessions.length > 0) {
        const saved = appendSessions(completedSessions);
        recordSavedNotice(saved);
      }
      if (switchedPhases > 0) {
        saveTimerState(state);
        if (notifyChime) {
          playPhaseChime(state.phase);
        }
      }
    }

    // Initial catch-up after mount (deferred out of the synchronous effect body).
    const initialTickId = window.setTimeout(() => syncFromClock(false), 0);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        syncFromClock(true);
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Refresh frequently when timer is running, gently every 30s otherwise for countdown/sky.
    const intervalMs = timer.status === "running" ? 250 : 30_000;
    const intervalId = window.setInterval(() => syncFromClock(true), intervalMs);

    return () => {
      window.clearTimeout(initialTickId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hydrated, timer.status]);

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

  function savePartialFocusIfNeeded(currentNow: number) {
    const partial = buildInterruptedSession(
      timer,
      currentNow,
      selectedSubjectId,
    );
    if (!partial) return;
    const [saved] = appendSessions([partial]);
    if (!saved) return;
    const subj = subjects.find((s) => s.id === saved.subjectId);
    setLastSavedNotice(
      `Saved ${subj?.name ?? "Deleted subject"} · ${formatFocusDuration(saved.actualFocusedMs)} (stopped)`,
    );
  }

  function handleStart() {
    if (timer.phase === "focus" && timer.status === "idle" && !selectedSubjectId) {
      return;
    }
    const currentNow = Date.now();
    setNow(currentNow);
    setLastSavedNotice(null);

    const isResuming = timer.status === "paused";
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
      ...timer,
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
  }

  function handlePause() {
    const currentNow = Date.now();
    setNow(currentNow);
    const remaining = computeRemainingMs(timer, currentNow);
    const elapsedSegment =
      timer.startedAt !== null
        ? Math.max(0, Math.min(timer.durationMs, currentNow - timer.startedAt))
        : 0;

    saveTimerState({
      ...timer,
      status: "paused",
      startedAt: null,
      remainingMsWhenPaused: remaining,
      accumulatedFocusMs:
        timer.phase === "focus"
          ? timer.accumulatedFocusMs + elapsedSegment
          : 0,
    });
  }

  function handleReset() {
    const currentNow = Date.now();
    setNow(currentNow);
    savePartialFocusIfNeeded(currentNow);

    const freshDuration = getPhaseDurationMs(
      timer.presetId,
      timer.customDurations,
      timer.phase,
    );
    saveTimerState({
      ...timer,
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
      ...timer,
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
      ...timer,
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
      <SkyBackground palette={skyPalette} />

      <main className="relative flex min-h-screen flex-col px-4 py-8 sm:px-6 sm:py-10">
        {/* ── Header ── */}
        <header className="flex w-full items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-indigo-300 shadow-[0_0_12px_rgba(165,180,252,0.8)]"
            />
            <h1 className="text-lg font-semibold tracking-tight text-white">
              Focusroom
            </h1>
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-2">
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
          </nav>
        </header>

        {/*
         * ── Split layout ──
         * lg+: two columns — timer on the left, notes panel on the right.
         * sm/md: single column; notes are in a slide-in drawer.
         */}
        <div className="mt-8 flex flex-1 flex-col lg:grid lg:grid-cols-[1fr_380px] lg:items-start lg:gap-6 xl:grid-cols-[1fr_440px]">

          {/* ── Left column: timer stack ── */}
          <div className="flex flex-col items-center gap-5">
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
              selectedSubject={hydrated ? activeSessionSubject : null}
              canStartFocus={hydrated && selectedSubjectId !== null}
              onStart={handleStart}
              onPause={handlePause}
              onReset={handleReset}
              onSwitchPhase={handleSwitchPhase}
            />

            {lastSavedNotice && (
              <p
                role="status"
                className="rounded-full border border-white/12 bg-slate-950/60 px-4 py-1.5 text-xs text-slate-200 backdrop-blur-md"
              >
                {lastSavedNotice}
              </p>
            )}

            <ExamCountdown
              goal={hydrated ? examGoal : null}
              countdown={countdown}
              palette={skyPalette}
              onSaveGoal={handleSaveGoal}
              onClearGoal={handleClearGoal}
            />

            <footer className="mt-4 text-center text-xs text-slate-300/60">
              Timer stays accurate in background tabs via timestamps.
            </footer>
          </div>

          {/* ── Right column / drawer: notes panel ── */}
          <NotesPanel
            subjectId={hydrated ? selectedSubjectId : null}
            subjectName={selectedSubject?.name ?? "No subject"}
            subjectColor={selectedSubject?.color ?? "#94a3b8"}
            isOpen={notesOpen}
            onClose={() => setNotesOpen(false)}
          />
        </div>
      </main>
    </>
  );
}
