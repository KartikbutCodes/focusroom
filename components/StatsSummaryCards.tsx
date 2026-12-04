"use client";

import {
  formatFocusDuration,
  type IntentionFinishRate,
  type FocusTotals,
  type StreakSummary,
} from "@/lib/stats";

interface StatsSummaryCardsProps {
  totals: FocusTotals;
  streak: StreakSummary;
  intentionFinishRate: IntentionFinishRate;
}

export function StatsSummaryCards({
  totals,
  streak,
  intentionFinishRate,
}: StatsSummaryCardsProps) {
  const streakLabel =
    streak.currentStreak === 1 ? "1 day" : `${streak.currentStreak} days`;

  const streakHint =
    streak.currentStreak === 0
      ? "Complete a full focus session to start"
      : streak.hasCompletedToday
        ? "Completed today"
        : "Active — finish one today to extend";

  return (
    <section
      aria-label="Focus summary"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
    >
      <div className="rounded-2xl border border-white/12 bg-slate-950/50 p-4 backdrop-blur-xl">
        <p className="text-[11px] font-medium tracking-wider text-slate-300/80 uppercase">
          Today
        </p>
        <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
          {formatFocusDuration(totals.todayMs)}
        </p>
      </div>

      <div className="rounded-2xl border border-white/12 bg-slate-950/50 p-4 backdrop-blur-xl">
        <p className="text-[11px] font-medium tracking-wider text-slate-300/80 uppercase">
          This week
        </p>
        <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
          {formatFocusDuration(totals.weekMs)}
        </p>
      </div>

      <div className="rounded-2xl border border-white/12 bg-slate-950/50 p-4 backdrop-blur-xl">
        <p className="text-[11px] font-medium tracking-wider text-slate-300/80 uppercase">
          All time
        </p>
        <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
          {formatFocusDuration(totals.allTimeMs)}
        </p>
      </div>

      <div className="rounded-2xl border border-white/12 bg-slate-950/50 p-4 backdrop-blur-xl">
        <p className="text-[11px] font-medium tracking-wider text-slate-300/80 uppercase">
          Streak
        </p>
        <p className="mt-2 font-mono text-2xl font-semibold text-amber-200 tabular-nums">
          {streakLabel}
        </p>
        <p className="mt-1 text-[11px] text-slate-300/75">{streakHint}</p>
      </div>

      <div className="rounded-2xl border border-white/12 bg-slate-950/50 p-4 backdrop-blur-xl">
        <p className="text-[11px] font-medium tracking-wider text-slate-300/80 uppercase">
          Intentions finished
        </p>
        <p className="mt-2 font-mono text-2xl font-semibold text-emerald-100 tabular-nums">
          {intentionFinishRate.percentage === null
            ? "—"
            : `${intentionFinishRate.percentage}%`}
        </p>
        <p className="mt-1 text-[11px] text-slate-300/75">
          {intentionFinishRate.ratedCount === 0
            ? "Rate a finished focus session"
            : `${intentionFinishRate.ratedCount} rated ${
                intentionFinishRate.ratedCount === 1 ? "session" : "sessions"
              }`}
        </p>
      </div>
    </section>
  );
}
