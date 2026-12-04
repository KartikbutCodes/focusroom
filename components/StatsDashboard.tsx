"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SkyBackground } from "@/components/SkyBackground";
import { DailyGoalRing } from "@/components/DailyGoalRing";
import { StatsSummaryCards } from "@/components/StatsSummaryCards";
import { SubjectHoursChart } from "@/components/SubjectHoursChart";
import { WeeklyActivityChart } from "@/components/WeeklyActivityChart";
import { BadgeCollection } from "@/components/BadgeCollection";
import { DataTools } from "@/components/DataTools";
import { deriveProgressBadges } from "@/lib/progress";
import { useStudyTheme } from "@/hooks/useStudyTheme";
import { computeExamCountdown, computeSkyPalette } from "@/lib/sky";
import {
  computeFocusTotals,
  computeDailyGoalProgress,
  computeIntentionFinishRate,
  computeLast7Days,
  computeStreak,
  computeSubjectBreakdown,
} from "@/lib/stats";
import {
  getExamSnapshot,
  getDailyGoalMinutesSnapshot,
  getServerExamSnapshot,
  getServerDailyGoalMinutesSnapshot,
  getServerSessionsSnapshot,
  getServerSubjectsSnapshot,
  getSessionsSnapshot,
  getSubjectsSnapshot,
  getBadgeTitleSnapshot,
  getServerBadgeTitleSnapshot,
  subscribeBadgeTitle,
  saveBadgeTitle,
  subscribeExam,
  subscribeDailyGoal,
  subscribeSessions,
  subscribeSubjects,
} from "@/lib/storage";

const noopSubscribe = () => () => {};

export function StatsDashboard() {
  const studyTheme = useStudyTheme();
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
  const subjects = useSyncExternalStore(
    subscribeSubjects,
    getSubjectsSnapshot,
    getServerSubjectsSnapshot,
  );
  const examGoal = useSyncExternalStore(
    subscribeExam,
    getExamSnapshot,
    getServerExamSnapshot,
  );
  const dailyGoalMinutes = useSyncExternalStore(
    subscribeDailyGoal,
    getDailyGoalMinutesSnapshot,
    getServerDailyGoalMinutesSnapshot,
  );
  const badgeTitle = useSyncExternalStore(subscribeBadgeTitle, getBadgeTitleSnapshot, getServerBadgeTitleSnapshot);

  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    const initId = window.setTimeout(() => setNow(Date.now()), 0);
    const intervalId = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(intervalId);
    };
  }, [hydrated]);

  const effectiveNow = now ?? 0;
  const countdown = computeExamCountdown(
    hydrated && now !== null ? examGoal : null,
    effectiveNow,
  );
  const skyPalette = computeSkyPalette(countdown.progress);

  const activeSessions = hydrated ? sessions : [];
  const activeSubjects = hydrated ? subjects : [];
  const hasData = hydrated && now !== null && activeSessions.length > 0;

  const totals =
    hydrated && now !== null
      ? computeFocusTotals(activeSessions, now)
      : { todayMs: 0, weekMs: 0, allTimeMs: 0 };
  const streak =
    hydrated && now !== null
      ? computeStreak(activeSessions, now)
      : { currentStreak: 0, hasCompletedToday: false };
  const subjectStats = computeSubjectBreakdown(activeSessions, activeSubjects);
  const last7Days =
    hydrated && now !== null ? computeLast7Days(activeSessions, now) : [];
  const dailyGoalProgress =
    hydrated && now !== null
      ? computeDailyGoalProgress(
          activeSessions,
          now,
          dailyGoalMinutes,
        )
      : computeDailyGoalProgress([], 0, dailyGoalMinutes);
  const intentionFinishRate = computeIntentionFinishRate(activeSessions);

  return (
    <>
      <SkyBackground palette={skyPalette} theme={studyTheme.theme} />

      <main className="app-page-main relative mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 py-8 sm:px-6 sm:py-10">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-indigo-300 shadow-[0_0_12px_rgba(165,180,252,0.8)]"
            />
            <h1 className="app-page-title text-lg font-semibold tracking-tight">
              Focus Stats
            </h1>
          </div>

          <Link
            href="/"
            className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-md transition-colors hover:bg-white/18"
          >
            Back to timer
          </Link>
        </header>

        {!hydrated || now === null ? (
          <div className="my-12 rounded-2xl border border-white/12 bg-slate-950/45 p-8 text-center text-sm text-slate-300 backdrop-blur-xl">
            Loading study stats...
          </div>
        ) : (
          <div className="mt-8 flex flex-col gap-5">
            <DailyGoalRing
              progress={dailyGoalProgress}
              goalMinutes={dailyGoalMinutes}
            />
            {!hasData ? (
              <section
                aria-label="No study data"
                className="flex flex-col items-center rounded-3xl border border-white/12 bg-slate-950/50 px-6 py-12 text-center backdrop-blur-xl"
              >
                <p className="text-base font-medium text-white">
                  No focus sessions recorded yet
                </p>
                <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-300/80">
                  Tag a subject and run a focus session to see your daily totals,
                  subject breakdown, weekly activity, and study streak.
                </p>
                <Link
                  href="/"
                  className="mt-6 rounded-full bg-white px-5 py-2 text-xs font-medium text-slate-950 shadow-lg transition-colors hover:bg-slate-100"
                >
                  Start a focus session
                </Link>
              </section>
            ) : (
              <>
                <StatsSummaryCards
                  totals={totals}
                  streak={streak}
                  intentionFinishRate={intentionFinishRate}
                />
                <SubjectHoursChart items={subjectStats} />
                <WeeklyActivityChart days={last7Days} />
              </>
            )}
            <BadgeCollection badges={deriveProgressBadges(activeSessions)} selectedTitle={badgeTitle} onSelectTitle={saveBadgeTitle} />
            <DataTools subjects={activeSubjects} />
          </div>
        )}
      </main>
    </>
  );
}
