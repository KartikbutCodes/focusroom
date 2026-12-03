"use client";

import { GroupMemberDistractionMetrics } from "@/components/GroupMemberDistractionMetrics";
import { GroupStatsMetric } from "@/components/GroupStatsMetric";
import type { GroupStats } from "@/lib/group-stats";
import {
  formatAverageAwayTime,
  formatGroupFocusedTime,
} from "@/lib/group-stats";

export function GroupDistractionSummary({
  stats,
  userId,
  metricsAvailable,
}: {
  stats: GroupStats;
  userId: string;
  metricsAvailable: boolean;
}) {
  const ownStats = stats.memberStats.find((member) => member.user_id === userId);

  return (
    <section
      aria-labelledby="distraction-summary-title"
      className="mt-5 space-y-4 rounded-2xl border border-white/12 bg-slate-950/60 p-5 backdrop-blur-md sm:p-6"
    >
      <div>
        <h3
          id="distraction-summary-title"
          className="text-lg font-semibold text-white"
        >
          Focus patterns
        </h3>
        <p className="mt-1 text-xs leading-5 text-slate-400">
          These are session patterns, not a measure of effort or ability.
        </p>
      </div>

      {!metricsAvailable && (
        <p
          role="status"
          className="rounded-xl border border-amber-200/15 bg-amber-100/5 px-3 py-2.5 text-xs leading-5 text-amber-100"
        >
          Distraction sharing needs the latest Supabase migration. Existing
          group focus stats still work; apply the migration to enable these
          measures.
        </p>
      )}

      <div className="rounded-xl border border-indigo-200/15 bg-indigo-300/5 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-semibold text-slate-100">
            Your focus snapshot
          </h4>
          {ownStats && (
            <span className="text-[11px] text-slate-400">
              {ownStats.focusSessionCount}{" "}
              {ownStats.focusSessionCount === 1 ? "session" : "sessions"} this
              week
            </span>
          )}
        </div>
        {!metricsAvailable || !ownStats || ownStats.trackedSessionCount === 0 ? (
          <p className="mt-3 text-xs leading-5 text-slate-400">
            {metricsAvailable
              ? "No distraction details are available for your sessions this week yet."
              : "Apply the latest Supabase migration to start sharing distraction details."}
          </p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <GroupStatsMetric
                label="Distractions"
                value={String(ownStats.distractionCount)}
              />
              <GroupStatsMetric
                label="Time away"
                value={formatGroupFocusedTime(ownStats.awayMs)}
              />
              <GroupStatsMetric
                label="Avg. time away"
                value={formatAverageAwayTime(ownStats.averageAwayMs)}
              />
            </div>
            {ownStats.trackedSessionCount < ownStats.focusSessionCount && (
              <p className="mt-2 text-[11px] leading-5 text-slate-400">
                Details are available for {ownStats.trackedSessionCount} of{" "}
                {ownStats.focusSessionCount} sessions; older sessions may not
                contain them.
              </p>
            )}
          </>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <GroupStatsMetric
          label="Group distractions this week"
          value={
            !metricsAvailable || stats.trackedSessionCount === 0
              ? "No tracked data"
              : String(stats.distractionCount)
          }
        />
        <GroupStatsMetric
          label="Group time away this week"
          value={
            !metricsAvailable || stats.trackedSessionCount === 0
              ? "No tracked data"
              : formatGroupFocusedTime(stats.awayMs)
          }
        />
      </div>

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-semibold text-slate-100">
            Member check-ins
          </h4>
          <p className="text-[11px] text-slate-400">
            Shared with everyone in this group
          </p>
        </div>
        {!metricsAvailable ? null : stats.memberStats.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            No group member activity to show yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {stats.memberStats.map((member) => (
              <GroupMemberDistractionMetrics
                key={member.user_id}
                member={member}
                isCurrentUser={member.user_id === userId}
              />
            ))}
          </ul>
        )}
      </div>

      {metricsAvailable && stats.trackedSessionCount < stats.sessionCount && (
        <p className="text-[11px] leading-5 text-slate-400">
          Distraction details are available for {stats.trackedSessionCount} of{" "}
          {stats.sessionCount} group sessions this week. Older sessions may not
          contain these measures.
        </p>
      )}
    </section>
  );
}
