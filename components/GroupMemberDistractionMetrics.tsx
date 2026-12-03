import {
  formatAverageAwayTime,
  formatGroupFocusedTime,
} from "@/lib/group-stats";
import type { GroupMemberStats } from "@/lib/group-stats";
import { GroupStatsMetric } from "@/components/GroupStatsMetric";

export function GroupMemberDistractionMetrics({
  member,
  isCurrentUser,
}: {
  member: GroupMemberStats;
  isCurrentUser: boolean;
}) {
  return (
    <li
      className={`rounded-xl border px-4 py-3 ${
        isCurrentUser
          ? "border-indigo-200/20 bg-indigo-300/8"
          : "border-white/8 bg-white/5"
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-slate-100">
          {member.nickname}
          {isCurrentUser && (
            <span className="ml-2 text-[10px] font-normal uppercase tracking-wide text-indigo-200">
              You
            </span>
          )}
        </p>
        <p className="text-xs text-slate-400">
          {member.focusSessionCount}{" "}
          {member.focusSessionCount === 1 ? "session" : "sessions"}
        </p>
      </div>
      {member.trackedSessionCount > 0 ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <GroupStatsMetric
              label="Distractions"
              value={String(member.distractionCount)}
            />
            <GroupStatsMetric
              label="Time away"
              value={formatGroupFocusedTime(member.awayMs)}
            />
            <GroupStatsMetric
              label="Avg. time away"
              value={formatAverageAwayTime(member.averageAwayMs)}
            />
          </div>
          {member.trackedSessionCount < member.focusSessionCount && (
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              Details are available for {member.trackedSessionCount} of{" "}
              {member.focusSessionCount} sessions.
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-xs text-slate-400">
          Distraction details are not tracked for this week&apos;s sessions.
        </p>
      )}
    </li>
  );
}
