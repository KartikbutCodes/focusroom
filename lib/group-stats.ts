export interface GroupStatsSession {
  user_id: string;
  started_at: string;
  focused_ms: number;
  completed: boolean;
  distractions: number | null;
  away_ms: number | null;
}

export interface GroupStatsMember {
  user_id: string;
  nickname: string;
}

export interface GroupMemberStats extends GroupStatsMember {
  focusedMs: number;
  focusSessionCount: number;
  trackedSessionCount: number;
  distractionCount: number;
  awayMs: number;
  averageAwayMs: number | null;
}

export interface GroupStats {
  weekStart: Date;
  weeklyFocusedMs: number;
  memberStats: GroupMemberStats[];
  streakDays: number;
  distractionCount: number;
  awayMs: number;
  trackedSessionCount: number;
  sessionCount: number;
}

export function getLocalWeekStart(date: Date): Date {
  const start = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

export function getStreakWindowStart(date: Date, days = 365): Date {
  const start = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  start.setDate(start.getDate() - Math.max(1, days));
  return start;
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function computeGroupStreak(
  completedSessions: GroupStatsSession[],
  now: Date,
): number {
  const completedDays = new Set(
    completedSessions
      .filter((session) => session.completed)
      .map((session) => new Date(session.started_at))
      .filter((date) => Number.isFinite(date.getTime()))
      .map(localDateKey),
  );

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const cursor = new Date(today);
  if (!completedDays.has(localDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!completedDays.has(localDateKey(cursor))) return 0;
  }

  let streakDays = 0;
  while (completedDays.has(localDateKey(cursor))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streakDays;
}

export function calculateGroupStats(
  weeklySessions: GroupStatsSession[],
  completedSessions: GroupStatsSession[],
  members: GroupStatsMember[],
  now: Date,
): GroupStats {
  const weekStart = getLocalWeekStart(now);
  const nowMs = now.getTime();
  const memberTotals = new Map<
    string,
    {
      focusedMs: number;
      focusSessionCount: number;
      trackedSessionCount: number;
      distractionCount: number;
      awayMs: number;
    }
  >();
  let weeklyFocusedMs = 0;
  let distractionCount = 0;
  let awayMs = 0;
  let trackedSessionCount = 0;
  let sessionCount = 0;

  for (const session of weeklySessions) {
    const startedAt = new Date(session.started_at).getTime();
    const focusedMs = Number.isFinite(session.focused_ms)
      ? Math.max(0, session.focused_ms)
      : 0;
    if (!Number.isFinite(startedAt) || startedAt < weekStart.getTime() || startedAt > nowMs) {
      continue;
    }
    weeklyFocusedMs += focusedMs;
    sessionCount += 1;
    const totals = memberTotals.get(session.user_id) ?? {
      focusedMs: 0,
      focusSessionCount: 0,
      trackedSessionCount: 0,
      distractionCount: 0,
      awayMs: 0,
    };
    totals.focusedMs += focusedMs;
    totals.focusSessionCount += 1;

    if (
      typeof session.distractions === "number" &&
      Number.isFinite(session.distractions) &&
      session.distractions >= 0 &&
      typeof session.away_ms === "number" &&
      Number.isFinite(session.away_ms) &&
      session.away_ms >= 0
    ) {
      const sessionDistractions = Math.floor(session.distractions);
      totals.trackedSessionCount += 1;
      totals.distractionCount += sessionDistractions;
      totals.awayMs += session.away_ms;
      distractionCount += sessionDistractions;
      awayMs += session.away_ms;
      trackedSessionCount += 1;
    }
    memberTotals.set(session.user_id, totals);
  }

  const normalizedMembers = new Map<string, GroupStatsMember>();
  for (const member of members) {
    normalizedMembers.set(member.user_id, {
      user_id: member.user_id,
      nickname:
        typeof member.nickname === "string" && member.nickname.trim()
          ? member.nickname.trim()
          : "Member",
    });
  }
  for (const userId of memberTotals.keys()) {
    if (!normalizedMembers.has(userId)) {
      normalizedMembers.set(userId, {
        user_id: userId,
        nickname: "Former member",
      });
    }
  }

  const memberStats = Array.from(normalizedMembers.values())
    .map((member) => {
      const totals = memberTotals.get(member.user_id);
      const memberDistractions = totals?.distractionCount ?? 0;
      const memberAwayMs = totals?.awayMs ?? 0;
      return {
        ...member,
        focusedMs: totals?.focusedMs ?? 0,
        focusSessionCount: totals?.focusSessionCount ?? 0,
        trackedSessionCount: totals?.trackedSessionCount ?? 0,
        distractionCount: memberDistractions,
        awayMs: memberAwayMs,
        averageAwayMs:
          memberDistractions > 0
            ? Math.round(memberAwayMs / memberDistractions)
            : null,
      };
    })
    .sort(
      (a, b) =>
        b.focusedMs - a.focusedMs ||
        (a.nickname || "").localeCompare(b.nickname || ""),
    );

  return {
    weekStart,
    weeklyFocusedMs,
    memberStats,
    streakDays: computeGroupStreak(completedSessions, now),
    distractionCount,
    awayMs,
    trackedSessionCount,
    sessionCount,
  };
}

export function formatGroupFocusedTime(focusedMs: number): string {
  const minutes = Math.floor(Math.max(0, focusedMs) / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes}m`;
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}m`;
}

export function formatAverageAwayTime(awayMs: number | null): string {
  if (awayMs === null) return "No away events";
  if (awayMs < 60_000) return "<1m";
  return formatGroupFocusedTime(awayMs);
}
