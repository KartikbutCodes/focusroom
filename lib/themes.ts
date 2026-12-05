import type { StudyThemeId } from "./types";

export const STUDY_THEMES: {
  id: StudyThemeId;
  name: string;
  requiredStreak: number;
}[] = [
  { id: "night-sky", name: "Midnight Mesh", requiredStreak: 0 },
  { id: "rainy-window", name: "Rainy Window", requiredStreak: 3 },
  { id: "pixel-room", name: "Pixel Room", requiredStreak: 7 },
];

export function getThemeUnlock(
  theme: StudyThemeId,
  bestStreak: number,
): { unlocked: boolean; requiredStreak: number; daysRemaining: number } {
  const definition = STUDY_THEMES.find((item) => item.id === theme);
  const requiredStreak = definition?.requiredStreak ?? 0;
  const safeBestStreak = Number.isFinite(bestStreak)
    ? Math.max(0, Math.floor(bestStreak))
    : 0;
  return {
    unlocked: safeBestStreak >= requiredStreak,
    requiredStreak,
    daysRemaining: Math.max(0, requiredStreak - safeBestStreak),
  };
}

export function isNightInLocalTime(hour: number): boolean {
  if (!Number.isFinite(hour)) return true;
  const localHour = Math.floor(hour);
  return localHour < 6 || localHour >= 19;
}
