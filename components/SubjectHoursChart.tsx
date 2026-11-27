"use client";

import { formatHoursLabel, type SubjectStat } from "@/lib/stats";

interface SubjectHoursChartProps {
  items: SubjectStat[];
}

export function SubjectHoursChart({ items }: SubjectHoursChartProps) {
  const maxMs = items.reduce((max, item) => Math.max(max, item.totalMs), 0);

  return (
    <section
      aria-label="Hours per subject"
      className="rounded-2xl border border-white/12 bg-slate-950/50 p-5 backdrop-blur-xl"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">Time by subject</h2>
        <span className="text-xs text-slate-400">
          {items.length} {items.length === 1 ? "subject" : "subjects"}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-3.5">
        {items.map((item) => {
          const widthPct =
            maxMs > 0 ? Math.max(4, Math.round((item.totalMs / maxMs) * 100)) : 0;

          return (
            <div key={item.key} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span
                    className={`truncate font-medium ${
                      item.isDeleted ? "italic text-slate-300" : "text-white"
                    }`}
                  >
                    {item.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    ({item.sessionCount})
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-[11px] text-slate-400">
                    {item.averageFocusScore === null
                      ? "No score"
                      : `Avg ${item.averageFocusScore}% focus`}
                  </span>
                  <span className="font-mono text-xs text-slate-200 tabular-nums">
                    {formatHoursLabel(item.totalMs)}
                  </span>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
