export interface GroupStatsSession {
  user_id: string;
  started_at: string;
  focused_ms: number;
  completed: boolean;
}

export interface GroupStatsMember {
  user_id: string;
  nickname: string;
}

export interface GroupMemberStats extends GroupStatsMember {
  focusedMs: number;
}

export interface GroupStats {
  weekStart: Date;
  weeklyFocusedMs: number;
  memberStats: GroupMemberStats[];
  streakDays: number;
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
  const weeklyTotals = new Map<string, number>();
  let weeklyFocusedMs = 0;

  for (const session of weeklySessions) {
    const startedAt = new Date(session.started_at).getTime();
    const focusedMs = Number.isFinite(session.focused_ms)
      ? Math.max(0, session.focused_ms)
      : 0;
    if (!Number.isFinite(startedAt) || startedAt < weekStart.getTime() || startedAt > nowMs) {
      continue;
    }
    weeklyFocusedMs += focusedMs;
    weeklyTotals.set(
      session.user_id,
      (weeklyTotals.get(session.user_id) ?? 0) + focusedMs,
    );
  }

  const memberStats = members
    .map((member) => ({
      ...member,
      focusedMs: weeklyTotals.get(member.user_id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.focusedMs - a.focusedMs ||
        a.nickname.localeCompare(b.nickname),
    );

  return {
    weekStart,
    weeklyFocusedMs,
    memberStats,
    streakDays: computeGroupStreak(completedSessions, now),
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
