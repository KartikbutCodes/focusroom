"use client";

import { formatFocusDuration, type DailyFocusStat } from "@/lib/stats";

interface WeeklyActivityChartProps {
  days: DailyFocusStat[];
}

export function WeeklyActivityChart({ days }: WeeklyActivityChartProps) {
  const maxMs = days.reduce((max, day) => Math.max(max, day.totalMs), 0);

  return (
    <section
      aria-label="Last 7 days focus activity"
      className="rounded-2xl border border-white/12 bg-slate-950/50 p-5 backdrop-blur-xl"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">Last 7 days</h2>
        <span className="text-xs text-slate-400">Local time</span>
      </div>

      <div className="mt-5 grid grid-cols-7 items-end gap-2 sm:gap-3">
        {days.map((day) => {
          const hasActivity = day.totalMs > 0;
          const heightPct =
            maxMs > 0 && hasActivity
              ? Math.max(12, Math.round((day.totalMs / maxMs) * 100))
              : 0;
          // Map relative focus intensity to opacity for a subtle heatmap feel.
          const intensity =
            maxMs > 0 && hasActivity ? 0.35 + (day.totalMs / maxMs) * 0.65 : 0.08;

          return (
            <div
              key={day.dateKey}
              className="flex flex-col items-center gap-2"
              title={`${day.dateLabel}: ${formatFocusDuration(day.totalMs)}`}
            >
              <span className="h-4 font-mono text-[10px] text-slate-300 tabular-nums">
                {hasActivity ? formatFocusDuration(day.totalMs) : "—"}
              </span>

              <div className="flex h-28 w-full items-end justify-center rounded-xl border border-white/8 bg-white/4 p-1.5">
                <div
                  className="w-full rounded-lg transition-all duration-500"
                  style={{
                    height: hasActivity ? `${heightPct}%` : "6px",
                    backgroundColor: hasActivity
                      ? `rgba(129, 140, 248, ${intensity.toFixed(2)})`
                      : "rgba(255, 255, 255, 0.08)",
                  }}
                />
              </div>

              <div className="text-center">
                <p
                  className={`text-[11px] font-medium ${
                    day.isToday ? "text-indigo-200" : "text-slate-300"
                  }`}
                >
                  {day.weekdayLabel}
                </p>
                <p className="text-[10px] text-slate-400">{day.dateLabel}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
