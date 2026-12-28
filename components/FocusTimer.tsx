"use client";

import { formatClock, getPhaseDurationMs } from "@/lib/timer";
import { formatFocusDuration } from "@/lib/stats";
import { getBreakMicroPrompt } from "@/lib/break-prompts";
import { NotificationSettings } from "@/components/NotificationSettings";
import type {
  FocusTone,
  PersistedTimerState,
  SoundSettings,
  StrictIdleThresholdMinutes,
  StrictModeSettings,
  Subject,
} from "@/lib/types";

interface FocusTimerProps {
  timer: PersistedTimerState;
  remainingMs: number;
  now: number;
  selectedSubject: Subject | null;
  intentionDraft: string;
  strictMode: StrictModeSettings;
  keepScreenAwake: boolean;
  tone: FocusTone;
  soundSettings: SoundSettings;
  canStartFocus: boolean;
  onToneChange: (tone: FocusTone) => void;
  onIntentionChange: (intention: string) => void;
  onStrictModeChange: (settings: StrictModeSettings) => void;
  onKeepScreenAwakeChange: (enabled: boolean) => void;
  onSoundSettingsChange: (settings: SoundSettings) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSwitchPhase: () => void;
}

const RING_RADIUS = 112;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function FocusTimer({
  timer,
  remainingMs,
  now,
  selectedSubject,
  intentionDraft,
  strictMode,
  keepScreenAwake,
  tone,
  soundSettings,
  canStartFocus,
  onToneChange,
  onIntentionChange,
  onStrictModeChange,
  onKeepScreenAwakeChange,
  onSoundSettingsChange,
  onStart,
  onPause,
  onReset,
  onSwitchPhase,
}: FocusTimerProps) {
  const isFocus = timer.phase === "focus";
  const isRunning = timer.status === "running";
  const isPaused = timer.status === "paused";
  const startBlocked = isFocus && !isRunning && !isPaused && !canStartFocus;

  // Use the full phase duration for the progress ring so pausing/resuming
  // preserves the visual arc instead of resetting to 100%.
  const fullPhaseMs = getPhaseDurationMs(
    timer.presetId,
    timer.customDurations,
    timer.phase,
  );
  const ratio =
    fullPhaseMs > 0 ? Math.min(1, Math.max(0, remainingMs / fullPhaseMs)) : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - ratio);

  const primaryLabel = isRunning ? "Pause" : isPaused ? "Resume" : "Start";
  const awayMs =
    timer.awayMs +
    (isRunning && timer.awayStartedAt !== null
      ? Math.max(0, now - timer.awayStartedAt)
      : 0);
  const hasDistractionActivity = timer.distractions > 0 || awayMs > 0;

  return (
    <section
      aria-label="Focus timer"
      data-timer-status={timer.status}
      data-timer-phase={timer.phase}
      className="app-timer-card flex w-full max-w-lg flex-col items-center rounded-3xl border border-white/12 bg-slate-950/50 px-5 py-6 shadow-2xl backdrop-blur-xl sm:px-8 sm:py-7"
    >
      {/* Phase & subject pills */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1 type-caption ${
            isFocus
              ? "border-indigo-300/25 bg-indigo-400/15 text-indigo-100"
              : "border-teal-300/25 bg-teal-400/15 text-role-cool"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isFocus ? "bg-indigo-300" : "bg-teal-300"
            } ${isRunning ? "animate-pulse" : ""}`}
          />
          {isFocus ? "Focus session" : "Break"}
        </span>

        {isFocus && selectedSubject && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/6 px-3 py-1 type-caption text-slate-200">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: selectedSubject.color }}
            />
            <span className="max-w-32 truncate">{selectedSubject.name}</span>
          </span>
        )}

        {timer.completedFocusCount > 0 && (
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1  type-caption text-slate-300">
            {timer.completedFocusCount}{" "}
            {timer.completedFocusCount === 1 ? "cycle" : "cycles"}
          </span>
        )}
      </div>

      {isFocus && timer.status === "idle" && (
        <label className="mb-3 w-full max-w-sm type-caption text-slate-300">
          What will you finish? <span className="text-slate-400">(optional)</span>
          <input
            type="text"
            maxLength={80}
            value={intentionDraft}
            onChange={(event) => onIntentionChange(event.currentTarget.value)}
            placeholder="One small thing is enough"
            className="mt-1 w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2 type-caption text-white placeholder:text-slate-400 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          />
        </label>
      )}

      {isFocus &&
        timer.status !== "idle" &&
        timer.sessionIntention?.trim() && (
          <p className="mb-3 max-w-sm text-center type-caption text-emerald-100">
            <span className="text-slate-300">Intention: </span>
            {timer.sessionIntention}
          </p>
        )}

      {!isFocus && (
        <p
          role="status"
          className="mb-3 max-w-sm rounded-xl border border-emerald-200/15 bg-emerald-200/5 px-4 py-2 text-center type-caption text-emerald-100"
        >
          {getBreakMicroPrompt(timer.completedFocusCount - 1)}
        </p>
      )}

      <div className="mb-4 flex w-full flex-wrap items-center justify-center gap-2">
        {isFocus &&
          timer.status !== "idle" &&
          hasDistractionActivity && (
            <span className="rounded-full border border-amber-200/15 bg-amber-200/8 px-3 py-1 type-caption text-amber-100/90">
              {timer.distractions}{" "}
              {timer.distractions === 1 ? "distraction" : "distractions"} ·{" "}
              {formatFocusDuration(awayMs)} away
            </span>
          )}
        <label className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 type-caption text-slate-300">
          Tone
          <span className="relative inline-flex items-center">
            <select
              aria-label="Distraction message tone"
              value={tone}
              onChange={(event) => {
                const nextTone = event.currentTarget.value;
                if (
                  nextTone === "gentle" ||
                  nextTone === "strict" ||
                  nextTone === "savage"
                ) {
                  onToneChange(nextTone);
                }
              }}
              className="tone-select appearance-none bg-transparent pr-4  text-white outline-none"
            >
              <option className="bg-slate-900" value="gentle">
                Gentle
              </option>
              <option className="bg-slate-900" value="strict">
                Strict
              </option>
              <option className="bg-slate-900" value="savage">
                Savage
              </option>
            </select>
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute right-0 h-3 w-3 text-slate-300"
              viewBox="0 0 16 16"
              fill="none"
            >
              <path
                d="m4 6 4 4 4-4"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            </svg>
          </span>
        </label>
      </div>

      <div className="mb-5 flex w-full justify-center">
        <div className="inline-flex flex-wrap items-center justify-center gap-0.5 rounded-xl border border-white/[0.08] bg-black/25 p-1 backdrop-blur-md">
          {isFocus && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-pressed={strictMode.enabled}
                onClick={() =>
                  onStrictModeChange({
                    ...strictMode,
                    enabled: !strictMode.enabled,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  strictMode.enabled
                    ? "bg-emerald-300/14 text-emerald-100"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${strictMode.enabled ? "bg-emerald-300" : "bg-white/20"}`}
                />
                Strict
              </button>
              {strictMode.enabled && (
                <select
                  aria-label="Strict idle threshold"
                  value={strictMode.thresholdMinutes}
                  onChange={(event) => {
                    const value = Number(event.currentTarget.value);
                    const thresholdMinutes: StrictIdleThresholdMinutes =
                      value === 2 || value === 5 || value === 10 ? value : 5;
                    onStrictModeChange({
                      ...strictMode,
                      thresholdMinutes,
                    });
                  }}
                  className="rounded-lg border border-white/10 bg-slate-950/80 px-2 py-1 text-xs text-slate-200 outline-none focus:border-emerald-300/60"
                >
                  <option value={2}>2m</option>
                  <option value={5}>5m</option>
                  <option value={10}>10m</option>
                </select>
              )}
            </div>
          )}
          {isFocus && <span aria-hidden="true" className="mx-1 h-3.5 w-px bg-white/10" />}
          <button
            type="button"
            aria-label={soundSettings.muted ? "Unmute sounds" : "Mute sounds"}
            aria-pressed={soundSettings.muted}
            onClick={() =>
              onSoundSettingsChange({
                ...soundSettings,
                muted: !soundSettings.muted,
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              !soundSettings.muted
                ? "bg-emerald-300/14 text-emerald-100"
                : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${!soundSettings.muted ? "bg-emerald-300" : "bg-white/20"}`}
            />
            {soundSettings.muted ? "Muted" : "Sound"}
          </button>
          <label className="inline-flex items-center gap-2 px-2.5 py-1 text-xs text-slate-400">
            <span className="tabular-nums">{Math.round(soundSettings.volume * 100)}%</span>
            <input
              aria-label="Sound volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={soundSettings.volume}
              onChange={(event) =>
                onSoundSettingsChange({
                  ...soundSettings,
                  volume: Number(event.currentTarget.value),
                })
              }
              className="w-16 accent-emerald-300"
            />
          </label>
          <span aria-hidden="true" className="mx-1 h-3.5 w-px bg-white/10" />
          <button
            type="button"
            aria-pressed={keepScreenAwake}
            onClick={() => onKeepScreenAwakeChange(!keepScreenAwake)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              keepScreenAwake
                ? "bg-emerald-300/14 text-emerald-100"
                : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${keepScreenAwake ? "bg-emerald-300" : "bg-white/20"}`}
            />
            Awake
          </button>
        </div>
      </div>

      {/* Circular countdown dial */}
      <div className="home-timer-dial relative flex h-48 w-48 items-center justify-center sm:h-52 sm:w-52">
        <span className="home-timer-glow" aria-hidden="true" />
        <svg
          className="-rotate-90 transform"
          width="256"
          height="256"
          viewBox="0 0 256 256"
          aria-hidden="true"
        >
          <circle
            cx="128"
            cy="128"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth="7"
          />
          <circle
            cx="128"
            cy="128"
            r={RING_RADIUS}
            fill="none"
            stroke={
              isFocus && selectedSubject
                ? selectedSubject.color
                : "var(--accent)"
            }
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            className="transition-none"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <time
            dateTime={`PT${Math.ceil(remainingMs / 1000)}S`}
            className="type-timer text-white"
          >
            {formatClock(remainingMs)}
          </time>
          <p className="mt-2 type-caption text-slate-300/80">
            {isRunning ? "In progress" : isPaused ? "Paused" : "Ready"}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="app-timer-actions mt-5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={isRunning ? onPause : onStart}
          disabled={startBlocked}
          className={`app-primary-button min-w-32 rounded-xl px-7 py-2.5 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70 disabled:cursor-not-allowed disabled:opacity-45 ${
            isRunning
              ? "border border-emerald-200/25 bg-emerald-300/15 text-emerald-50 hover:bg-emerald-300/25"
              : "bg-[#e9f8ef] text-[#06120c] shadow-[0_10px_28px_-10px_rgba(77,242,161,0.45)] hover:bg-white"
          }`}
        >
          {primaryLabel}
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={timer.status === "idle"}
          className="app-secondary-button rounded-xl border border-white/10 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reset
        </button>
      </div>

      {startBlocked && (
        <p className="mt-3 text-center type-caption text-slate-300">
          Create and pick a subject to start.
        </p>
      )}

      <button
        type="button"
        onClick={onSwitchPhase}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 type-caption text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-emerald-100"
      >
        <span aria-hidden="true">⇄</span>
        Switch to {isFocus ? "Break" : "Focus"}
      </button>
      <NotificationSettings />
    </section>
  );
}
