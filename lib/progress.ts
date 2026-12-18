import type { StudySession } from "./types";

export type BadgeId =
  | "first-session"
  | "streak-3"
  | "streak-7"
  | "streak-30"
  | "hours-10"
  | "hours-50"
  | "night-owl"
  | "early-bird"
  | "steady-focus";

export interface ProgressBadge {
  id: BadgeId;
  title: string;
  description: string;
  current: number;
  target: number;
  earned: boolean;
}

const HOUR_MS = 60 * 60 * 1_000;

const BADGE_DEFINITIONS: Omit<ProgressBadge, "current" | "earned">[] = [
  { id: "first-session", title: "Showing up", description: "Complete a focus session to earn this badge.", target: 1 },
  { id: "streak-3", title: "3-day streak", description: "Complete a session on 3 consecutive local days.", target: 3 },
  { id: "streak-7", title: "7-day streak", description: "Complete a session on 7 consecutive local days.", target: 7 },
  { id: "streak-30", title: "30-day streak", description: "Complete a session on 30 consecutive local days.", target: 30 },
  { id: "hours-10", title: "10 focus hours", description: "Record 10 total hours of focused time.", target: 10 },
  { id: "hours-50", title: "50 focus hours", description: "Record 50 total hours of focused time.", target: 50 },
  { id: "night-owl", title: "Night owl", description: "Start 10 sessions after 10 pm local time.", target: 10 },
  { id: "early-bird", title: "Early bird", description: "Start 10 sessions before 7 am local time.", target: 10 },
  { id: "steady-focus", title: "Steady focus", description: "Score 90% or higher in 5 sessions.", target: 5 },
];

function localDayKey(timestamp: number): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function bestCompletedStreak(sessions: StudySession[]): number {
  const days = Array.from(
    new Set(
      sessions
        .filter((session) => session.completed && Number.isFinite(session.startedAt))
        .map((session) => localDayKey(session.startedAt))
        .filter(Boolean),
    ),
  ).sort();

  let best = 0;
  let current = 0;
  let previous: string | null = null;
  for (const day of days) {
    if (previous === null) {
      current = 1;
    } else {
      const [year, month, date] = previous.split("-").map(Number);
      const next = new Date(year, month - 1, date + 1);
      const nextKey = localDayKey(next.getTime());
      current = nextKey === day ? current + 1 : 1;
    }
    best = Math.max(best, current);
    previous = day;
  }
  return best;
}

function focusScore(session: StudySession): number | null {
  if (
    typeof session.focusScore === "number" &&
    Number.isFinite(session.focusScore)
  ) {
    return Math.min(100, Math.max(0, Math.round(session.focusScore)));
  }
  if (
    session.distractions === undefined ||
    session.awayMs === undefined ||
    session.idleMs === undefined
  ) {
    return null;
  }
  const focused = Math.max(0, session.actualFocusedMs);
  const total = focused + Math.max(0, session.awayMs) + Math.max(0, session.idleMs);
  return total > 0 ? Math.round((focused / total) * 100) : null;
}

export function deriveProgressBadges(sessions: StudySession[]): ProgressBadge[] {
  const validSessions = sessions.filter((session) =>
    Number.isFinite(session.startedAt) && Number.isFinite(session.actualFocusedMs),
  );
  const totalHours =
    validSessions.reduce((total, session) => total + Math.max(0, session.actualFocusedMs), 0) /
    HOUR_MS;
  const bestStreak = bestCompletedStreak(validSessions);
  const nightSessions = validSessions.filter(
    (session) => new Date(session.startedAt).getHours() >= 22,
  ).length;
  const earlySessions = validSessions.filter(
    (session) => new Date(session.startedAt).getHours() < 7,
  ).length;
  const steadySessions = validSessions.filter((session) => {
    const score = focusScore(session);
    return score !== null && score >= 90;
  }).length;

  const currentByBadge: Record<BadgeId, number> = {
    "first-session": validSessions.length,
    "streak-3": bestStreak,
    "streak-7": bestStreak,
    "streak-30": bestStreak,
    "hours-10": totalHours,
    "hours-50": totalHours,
    "night-owl": nightSessions,
    "early-bird": earlySessions,
    "steady-focus": steadySessions,
  };

  return BADGE_DEFINITIONS.map((badge) => {
    const current = currentByBadge[badge.id];
    return { ...badge, current, earned: current >= badge.target };
  });
}
