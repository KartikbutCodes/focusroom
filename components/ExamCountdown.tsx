"use client";

import { useState } from "react";
import type { ExamCountdownSnapshot } from "@/lib/sky";
import type { ExamGoal } from "@/lib/types";
import { ExamCalendarImport } from "@/components/ExamCalendarImport";

interface ExamCountdownProps {
  goal: ExamGoal | null;
  countdown: ExamCountdownSnapshot;
  onSaveGoal: (goal: ExamGoal) => void;
  onClearGoal: () => void;
}

export function ExamCountdown({
  goal,
  countdown,
  onSaveGoal,
  onClearGoal,
}: ExamCountdownProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(goal?.name ?? "");
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  const [targetTime, setTargetTime] = useState(goal?.targetTime ?? "09:00");

  function openEditor() {
    setName(goal?.name ?? "");
    setTargetDate(goal?.targetDate ?? "");
    setTargetTime(goal?.targetTime ?? "09:00");
    setIsEditing(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !targetDate) return;
    onSaveGoal({
      name: trimmed,
      targetDate,
      targetTime: targetTime || "09:00",
    });
    setIsEditing(false);
  }

  function handleClear() {
    onClearGoal();
    setIsEditing(false);
  }

  return (
    <section
      aria-label="Exam countdown"
      className="w-full max-w-md border-l border-emerald-200/25 py-2 pl-4"
    >
      {!isEditing ? (
        <div className="flex items-center justify-between gap-4">
          {countdown.hasGoal && goal ? (
            <div className="min-w-0">
              <div className="min-w-0">
                <span className="truncate type-body   text-white">
                  {goal.name}
                </span>
              </div>

              {countdown.isPast ? (
                <p className="mt-1 type-caption text-slate-300">
                  {countdown.daysSince === 1
                    ? "Exam passed yesterday"
                    : `Exam passed ${countdown.daysSince} days ago`}
                </p>
              ) : countdown.isReached ? (
                <p className="mt-1 type-caption text-emerald-200">
                  Exam day is today — good luck!
                </p>
              ) : (
                <p className="mt-1  type-caption text-slate-300 tabular-nums">
                  <span className="type-body  text-white">
                    {countdown.daysLeft}
                  </span>
                  d{" "}
                  <span className="type-body  text-white">
                    {countdown.hoursLeft}
                  </span>
                  h{" "}
                  {countdown.daysLeft === 0 && (
                    <>
                      <span className="type-body  text-white">
                        {countdown.minutesLeft}
                      </span>
                      m{" "}
                    </>
                  )}
                  <span className=" text-slate-400">left</span>
                </p>
              )}
            </div>
          ) : (
            <div>
              <p className="type-heading text-white">
                No exam date set
              </p>
              <p className="mt-0.5 type-caption text-slate-300/80">
                Set an exam to shift the sky from dusk to dawn as it nears.
              </p>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1">
            {countdown.isPast && goal && (
              <button
                type="button"
                onClick={handleClear}
                className="min-h-10 shrink-0 px-2 type-caption text-slate-300 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-reduce:transition-none"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={openEditor}
              className="min-h-10 shrink-0 px-2 type-caption  text-emerald-100 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-reduce:transition-none"
            >
              {countdown.hasGoal ? "Edit" : "Set exam"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="type-eyebrow text-slate-300">Target exam</p>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="type-caption text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <input
            type="text"
            required
            maxLength={60}
            placeholder="e.g., Organic Chemistry Final"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-white/8 px-3 py-2 type-body text-white placeholder:text-slate-400 outline-none focus:border-indigo-300/60"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1 type-caption text-slate-300">
              Exam date
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 type-caption text-white outline-none focus:border-indigo-300/60"
              />
            </label>
            <label className="flex flex-col gap-1 type-caption text-slate-300">
              Time
              <input
                type="time"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                className="rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 type-caption text-white outline-none focus:border-indigo-300/60"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-1">
            {goal ? (
              <button
                type="button"
                onClick={handleClear}
                className="type-caption text-rose-300/80 hover:text-rose-200"
              >
                Remove exam
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="rounded-xl bg-white px-4 py-1.5 type-caption  text-slate-950 transition-colors hover:bg-slate-100"
            >
              Save
            </button>
          </div>
          <ExamCalendarImport onUseEvent={(event) => {
            setName(event.name);
            setTargetDate(event.targetDate);
            setTargetTime(event.targetTime);
            onSaveGoal(event);
            setIsEditing(false);
          }} />
        </form>
      )}
    </section>
  );
}
