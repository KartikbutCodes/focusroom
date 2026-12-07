"use client";

import { useState } from "react";
import { formatFocusDuration, type DailyGoalProgress } from "@/lib/stats";

interface DailyGoalRingProps {
  progress: DailyGoalProgress;
  goalMinutes: number;
  onGoalChange?: (minutes: number) => void;
  variant?: "card" | "inline";
}

const RADIUS = 25;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function DailyGoalRing({
  progress,
  goalMinutes,
  onGoalChange,
  variant = "card",
}: DailyGoalRingProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const percentage = Math.round(progress.progress * 100);

  function commitGoal() {
    if (draft === null) return;
    const value = Number(draft);
    if (
      Number.isFinite(value) &&
      value >= 1 &&
      value <= 1440 &&
      Math.round(value) !== goalMinutes
    ) {
      onGoalChange?.(Math.round(value));
    }
    setDraft(null);
  }

  return (
    <section
      aria-label="Daily focus goal"
      className={`flex items-center gap-3 text-xs text-slate-200 ${
        variant === "inline"
          ? "px-1 py-2"
          : "rounded-2xl border border-white/10 bg-slate-950/45 px-3 py-2.5 backdrop-blur-md"
      }`}
    >
      <div className="relative h-14 w-14 shrink-0" aria-hidden="true">
        <svg viewBox="0 0 64 64" className="-rotate-90">
          <circle
            cx="32"
            cy="32"
            r={RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="5"
          />
          <circle
            cx="32"
            cy="32"
            r={RADIUS}
            fill="none"
            stroke="#6ee7b7"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - progress.progress)}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-semibold text-white tabular-nums">
          {percentage}%
        </span>
      </div>
      <div className="min-w-0">
        <p className="font-medium text-white">Daily focus goal</p>
        <p className="mt-0.5 text-[11px] text-slate-300">
          {progress.reached
            ? "Goal reached — lovely work."
            : `${formatFocusDuration(progress.focusedMs)} of ${formatFocusDuration(progress.goalMs)}`}
        </p>
        {onGoalChange ? (
          <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-300">
            Target
            <input
              aria-label="Daily focus goal in minutes"
              type="number"
              min={1}
              max={1440}
              step={5}
              value={draft ?? String(goalMinutes)}
              onChange={(event) => setDraft(event.currentTarget.value)}
              onBlur={commitGoal}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              className="w-16 rounded-md border border-white/15 bg-white/8 px-1.5 py-0.5 text-center font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            />
            min
          </label>
        ) : (
          <p className="mt-1 text-[11px] text-slate-400">
            {progress.remainingMs > 0
              ? `${formatFocusDuration(progress.remainingMs)} to go`
              : "Keep the rhythm going"}
          </p>
        )}
      </div>
    </section>
  );
}
