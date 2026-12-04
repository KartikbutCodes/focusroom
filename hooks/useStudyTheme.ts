"use client";

import { useSyncExternalStore } from "react";
import {
  getServerSessionsSnapshot,
  getServerStudyThemeSnapshot,
  getSessionsSnapshot,
  getStudyThemeSnapshot,
  saveStudyTheme,
  subscribeSessions,
  subscribeStudyTheme,
} from "@/lib/storage";
import { computeBestStreak } from "@/lib/stats";
import { getThemeUnlock } from "@/lib/themes";
import type { StudyThemeId } from "@/lib/types";

const noopSubscribe = () => () => {};

export function useStudyTheme() {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const sessions = useSyncExternalStore(
    subscribeSessions,
    getSessionsSnapshot,
    getServerSessionsSnapshot,
  );
  const savedTheme = useSyncExternalStore(
    subscribeStudyTheme,
    getStudyThemeSnapshot,
    getServerStudyThemeSnapshot,
  );
  const bestStreak = hydrated ? computeBestStreak(sessions) : 0;
  const theme: StudyThemeId = getThemeUnlock(savedTheme, bestStreak).unlocked
    ? savedTheme
    : "night-sky";

  function selectTheme(nextTheme: StudyThemeId) {
    if (getThemeUnlock(nextTheme, bestStreak).unlocked) {
      saveStudyTheme(nextTheme);
    }
  }

  return { sessions: hydrated ? sessions : [], bestStreak, theme, selectTheme };
}
