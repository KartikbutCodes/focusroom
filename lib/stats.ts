import type { StudySession, Subject } from "./types";

const DAY_MS = 86_400_000;
const DELETED_SUBJECT_KEY = "__deleted__";
const DELETED_SUBJECT_COLOR = "#94a3b8";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export interface FocusTotals {
  todayMs: number;
  weekMs: number;
  allTimeMs: number;
}

export interface SubjectStat {
  key: string;
  name: string;
  color: string;
  totalMs: number;
  sessionCount: number;
  averageFocusScore: number | null;
  isDeleted: boolean;
}

export interface DailyFocusStat {
  dateKey: string;
  weekdayLabel: string;
  dateLabel: string;
  totalMs: number;
  completedCount: number;
  isToday: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  hasCompletedToday: boolean;
}

export interface DailyGoalProgress {
  focusedMs: number;
  goalMs: number;
  progress: number;
  remainingMs: number;
  reached: boolean;
}

export interface IntentionFinishRate {
  percentage: number | null;
  ratedCount: number;
}

export function computeDailyGoalProgress(
  sessions: StudySession[],
  nowMs: number,
  goalMinutes: number,
  activeFocusMs = 0,
): DailyGoalProgress {
  const safeGoalMinutes = Number.isFinite(goalMinutes)
    ? Math.min(1440, Math.max(1, Math.round(goalMinutes)))
    : 120;
  const todayStart = getLocalDayStartMs(nowMs);
  const savedTodayMs = sessions.reduce((total, session) => {
    if (session.startedAt < todayStart || session.startedAt > nowMs) {
      return total;
    }
    return total + Math.max(0, session.actualFocusedMs);
  }, 0);
  const focusedMs = Math.max(0, savedTodayMs + activeFocusMs);
  const goalMs = safeGoalMinutes * 60_000;

  return {
    focusedMs,
    goalMs,
    progress: Math.min(1, focusedMs / goalMs),
    remainingMs: Math.max(0, goalMs - focusedMs),
    reached: focusedMs >= goalMs,
  };
}

export function computeIntentionFinishRate(
  sessions: StudySession[],
): IntentionFinishRate {
  let ratedCount = 0;
  let finishedCount = 0;

  for (const session of sessions) {
    const result = session.intentionResult;
    if (
      !session.completed ||
      !session.intention?.trim() ||
      (result !== "yes" && result !== "partly" && result !== "no")
    ) {
      continue;
    }
    ratedCount += 1;
    if (result === "yes") finishedCount += 1;
  }

  return {
    percentage:
      ratedCount > 0 ? Math.round((finishedCount / ratedCount) * 100) : null,
    ratedCount,
  };
}

export function computeFocusScore(
  session: Pick<
    StudySession,
    "actualFocusedMs" | "distractions" | "awayMs" | "idleMs" | "focusScore"
  >,
): number | null {
  // Always honor the score stored at save time; never recompute old sessions.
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
  const focusedMs = Math.max(0, session.actualFocusedMs);
  const awayMs = Math.max(0, session.awayMs ?? 0);
  const idleMs = Math.max(0, session.idleMs ?? 0);
  const sessionTimeMs = focusedMs + awayMs + idleMs;
  if (sessionTimeMs === 0) return null;
  return Math.round((focusedMs / sessionTimeMs) * 100);
}

/**
 * Formats a timestamp as YYYY-MM-DD in the user's local timezone (never UTC).
 */
export function toLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getLocalDayStartMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Returns local Monday 00:00:00.000 of the week containing `timestampMs`.
 */
export function getLocalWeekStartMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  const diffFromMonday = (d.getDay() + 6) % 7;
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() - diffFromMonday,
  ).getTime();
}

function addLocalDays(dayStartMs: number, deltaDays: number): number {
  const d = new Date(dayStartMs);
  // Construct from calendar fields so DST transitions do not shift the local date.
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + deltaDays,
  ).getTime();
}

export function computeFocusTotals(
  sessions: StudySession[],
  nowMs: number,
): FocusTotals {
  const todayStart = getLocalDayStartMs(nowMs);
  const weekStart = getLocalWeekStartMs(nowMs);

  let todayMs = 0;
  let weekMs = 0;
  let allTimeMs = 0;

  for (const session of sessions) {
    const focused = Math.max(0, session.actualFocusedMs);
    allTimeMs += focused;
    if (session.startedAt >= weekStart) {
      weekMs += focused;
    }
    if (session.startedAt >= todayStart) {
      todayMs += focused;
    }
  }

  return { todayMs, weekMs, allTimeMs };
}

export function computeSubjectBreakdown(
  sessions: StudySession[],
  subjects: Subject[],
): SubjectStat[] {
  const subjectById = new Map<string, Subject>();
  for (const subject of subjects) {
    subjectById.set(subject.id, subject);
  }

  const buckets = new Map<string, SubjectStat>();
  const scoreTotals = new Map<string, { total: number; count: number }>();

  for (const session of sessions) {
    const focused = Math.max(0, session.actualFocusedMs);
    const matched = subjectById.get(session.subjectId);
    const key = matched ? matched.id : DELETED_SUBJECT_KEY;
    const focusScore = computeFocusScore(session);
    if (focusScore !== null) {
      const scoreTotal = scoreTotals.get(key) ?? { total: 0, count: 0 };
      scoreTotal.total += focusScore;
      scoreTotal.count += 1;
      scoreTotals.set(key, scoreTotal);
    }

    const existing = buckets.get(key);
    if (existing) {
      existing.totalMs += focused;
      existing.sessionCount += 1;
    } else {
      buckets.set(key, {
        key,
        name: matched ? matched.name : "Deleted subject",
        color: matched ? matched.color : DELETED_SUBJECT_COLOR,
        totalMs: focused,
        sessionCount: 1,
        averageFocusScore: null,
        isDeleted: !matched,
      });
    }
  }

  for (const [key, stat] of buckets) {
    const scoreTotal = scoreTotals.get(key);
    stat.averageFocusScore =
      scoreTotal && scoreTotal.count > 0
        ? Math.round(scoreTotal.total / scoreTotal.count)
        : null;
  }

  return Array.from(buckets.values()).sort((a, b) => b.totalMs - a.totalMs);
}

export function computeLast7Days(
  sessions: StudySession[],
  nowMs: number,
): DailyFocusStat[] {
  const todayStart = getLocalDayStartMs(nowMs);
  const byDay = new Map<string, { totalMs: number; completedCount: number }>();

  for (const session of sessions) {
    const key = toLocalDateKey(session.startedAt);
    const prev = byDay.get(key) ?? { totalMs: 0, completedCount: 0 };
    prev.totalMs += Math.max(0, session.actualFocusedMs);
    if (session.completed) {
      prev.completedCount += 1;
    }
    byDay.set(key, prev);
  }

  const days: DailyFocusStat[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const dayStart = addLocalDays(todayStart, offset);
    const d = new Date(dayStart);
    const dateKey = toLocalDateKey(dayStart);
    const entry = byDay.get(dateKey);

    days.push({
      dateKey,
      weekdayLabel: offset === 0 ? "Today" : WEEKDAY_NAMES[d.getDay()],
      dateLabel: `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`,
      totalMs: entry?.totalMs ?? 0,
      completedCount: entry?.completedCount ?? 0,
      isToday: offset === 0,
    });
  }

  return days;
}

/**
 * Counts consecutive local days with >= 1 completed session.
 * If today has no completed session yet, checks starting from yesterday
 * so an active streak does not break mid-day before the user finishes one.
 */
export function computeStreak(
  sessions: StudySession[],
  nowMs: number,
): StreakSummary {
  const completedDayKeys = new Set<string>();
  for (const session of sessions) {
    if (session.completed) {
      completedDayKeys.add(toLocalDateKey(session.startedAt));
    }
  }

  const todayStart = getLocalDayStartMs(nowMs);
  const todayKey = toLocalDateKey(todayStart);
  const yesterdayStart = addLocalDays(todayStart, -1);
  const yesterdayKey = toLocalDateKey(yesterdayStart);

  const hasCompletedToday = completedDayKeys.has(todayKey);

  let cursorMs: number | null = null;
  if (hasCompletedToday) {
    cursorMs = todayStart;
  } else if (completedDayKeys.has(yesterdayKey)) {
    cursorMs = yesterdayStart;
  }

  if (cursorMs === null) {
    return { currentStreak: 0, hasCompletedToday: false };
  }

  let streak = 0;
  while (completedDayKeys.has(toLocalDateKey(cursorMs))) {
    streak += 1;
    cursorMs = addLocalDays(cursorMs, -1);
    // Guard against absurdly long loops (> 50 years).
    if (streak > 20_000 || todayStart - cursorMs > 20_000 * DAY_MS) break;
  }

  return { currentStreak: streak, hasCompletedToday };
}

export function computeBestStreak(
  sessions: Pick<StudySession, "startedAt" | "completed">[],
): number {
  const completedDays = new Set(
    sessions
      .filter((session) => session.completed)
      .map((session) => toLocalDateKey(session.startedAt)),
  );
  const sortedDays = Array.from(completedDays).sort();
  let bestStreak = 0;
  let currentStreak = 0;
  let previousDay: string | null = null;

  for (const day of sortedDays) {
    if (previousDay === null) {
      currentStreak = 1;
    } else {
      const [year, month, date] = previousDay.split("-").map(Number);
      const nextDay = toLocalDateKey(new Date(year, month - 1, date + 1).getTime());
      currentStreak = nextDay === day ? currentStreak + 1 : 1;
    }
    bestStreak = Math.max(bestStreak, currentStreak);
    previousDay = day;
  }

  return bestStreak;
}

export function formatFocusDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  if (safeMs === 0) return "0m";

  const totalSeconds = Math.round(safeMs / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }

  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export function formatHoursLabel(ms: number): string {
  const hours = Math.max(0, ms) / 3_600_000;
  if (hours >= 0.1) {
    return `${hours.toFixed(1)}h`;
  }
  return formatFocusDuration(ms);
}
