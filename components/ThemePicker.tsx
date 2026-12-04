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
      className="w-full max-w-md rounded-2xl border border-white/12 bg-slate-950/45 px-4 py-3 backdrop-blur-xl"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-medium tracking-wider text-slate-200 uppercase">
          Room theme
        </h2>
        <span className="text-[10px] text-slate-400">
          Best streak: {bestStreak} {bestStreak === 1 ? "day" : "days"}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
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
              className={`rounded-full border px-3 py-1.5 text-[11px] transition-colors focus-visible:ring-2 focus-visible:ring-emerald-300 ${
                selected
                  ? "border-emerald-200/45 bg-emerald-300/15 font-semibold text-emerald-50"
                  : unlock.unlocked
                    ? "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                    : "cursor-not-allowed border-white/8 bg-white/3 text-slate-400"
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
