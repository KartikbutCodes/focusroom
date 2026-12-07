"use client";

import type { StudySession, StudyThemeId } from "@/lib/types";
import { computeBestStreak } from "@/lib/stats";
import { STUDY_THEMES, getThemeUnlock } from "@/lib/themes";

interface ThemePickerProps {
  sessions: StudySession[];
  selectedTheme: StudyThemeId;
  onSelect: (theme: StudyThemeId) => void;
}

export function ThemePicker({
  sessions,
  selectedTheme,
  onSelect,
}: ThemePickerProps) {
  const bestStreak = computeBestStreak(sessions);

  return (
    <section
      aria-label="Study room themes"
      className="w-full max-w-md px-1 py-1"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[10px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
          Room theme
        </h2>
        <span className="text-[10px] text-slate-500">
          Best streak: {bestStreak} {bestStreak === 1 ? "day" : "days"}
        </span>
      </div>
        <div className="mt-2 flex flex-wrap gap-x-1.5 gap-y-1">
        {STUDY_THEMES.map((theme) => {
          const unlock = getThemeUnlock(theme.id, bestStreak);
          const selected = selectedTheme === theme.id && unlock.unlocked;
          return (
            <button
              key={theme.id}
              type="button"
              disabled={!unlock.unlocked}
              aria-pressed={selected}
              title={
                unlock.unlocked
                  ? theme.name
                  : `Reach a ${theme.requiredStreak}-day best streak to unlock`
              }
              onClick={() => onSelect(theme.id)}
              className={`min-h-9 rounded-full border px-3 py-1.5 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-reduce:transition-none ${
                selected
                  ? "border-emerald-200/30 bg-emerald-300/10 font-semibold text-emerald-50"
                  : unlock.unlocked
                    ? "border-transparent bg-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
                    : "cursor-not-allowed border-transparent bg-transparent text-slate-500"
              }`}
            >
              {unlock.unlocked
                ? theme.name
                : `${theme.name} · ${theme.requiredStreak}-day streak`}
            </button>
          );
        })}
      </div>
    </section>
  );
}
