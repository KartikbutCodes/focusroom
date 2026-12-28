import type { ExamGoal } from "./types";

/**
 * Sky shifts smoothly from dusk (30+ days before exam) through deep night
 * to dawn (exam day / <24 hours remaining).
 */
const HORIZON_DAYS = 30;

interface SkyStop {
  at: number;
  stageLabel: string;
  top: [number, number, number];
  mid: [number, number, number];
  horizon: [number, number, number];
  glow: [number, number, number, number];
  starOpacity: number;
}

const SKY_STOPS: SkyStop[] = [
  {
    at: 0,
    stageLabel: "Dusk",
    top: [18, 14, 41],
    mid: [40, 25, 66],
    horizon: [107, 48, 84],
    glow: [244, 143, 107, 0.28],
    starOpacity: 0.55,
  },
  {
    at: 0.35,
    stageLabel: "Deep Night",
    top: [5, 8, 22],
    mid: [11, 19, 43],
    horizon: [22, 36, 71],
    glow: [99, 102, 241, 0.2],
    starOpacity: 0.95,
  },
  {
    at: 0.72,
    stageLabel: "Astronomical Twilight",
    top: [10, 18, 42],
    mid: [24, 41, 82],
    horizon: [64, 59, 107],
    glow: [167, 139, 250, 0.26],
    starOpacity: 0.65,
  },
  {
    at: 1,
    stageLabel: "Dawn",
    top: [20, 35, 71],
    mid: [47, 69, 110],
    horizon: [184, 107, 104],
    glow: [251, 191, 128, 0.42],
    starOpacity: 0.18,
  },
];

export interface ExamCountdownSnapshot {
  hasGoal: boolean;
  isReached: boolean;
  isPast: boolean;
  daysSince: number;
  daysLeft: number;
  hoursLeft: number;
  minutesLeft: number;
  /** 0 = dusk (far), 1 = dawn (exam arrived) */
  progress: number;
}

export interface SkyPalette {
  stageLabel: string;
  topColor: string;
  midColor: string;
  horizonColor: string;
  glowColor: string;
  starOpacity: number;
  progress: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): string {
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function lerpRgba(
  a: [number, number, number, number],
  b: [number, number, number, number],
  t: number,
): string {
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  const alpha = lerp(a[3], b[3], t).toFixed(2);
  return `rgba(${r}, ${g}, ${bl}, ${alpha})`;
}

/**
 * Parses YYYY-MM-DD + HH:mm explicitly as local wall-clock time so
 * `new Date("YYYY-MM-DD")` never shifts by a timezone offset.
 */
export function getExamTargetTimestamp(goal: ExamGoal): number | null {
  if (!goal.targetDate) return null;
  const time = goal.targetTime || "09:00";
  const parsed = new Date(`${goal.targetDate}T${time}:00`);
  const timestamp = parsed.getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

export function computeExamCountdown(
  goal: ExamGoal | null,
  now: number,
): ExamCountdownSnapshot {
  if (!goal) {
    return {
      hasGoal: false,
      isReached: false,
      isPast: false,
      daysSince: 0,
      daysLeft: 0,
      hoursLeft: 0,
      minutesLeft: 0,
      progress: 0.28,
    };
  }

  const targetMs = getExamTargetTimestamp(goal);
  if (targetMs === null) {
    return {
      hasGoal: false,
      isReached: false,
      isPast: false,
      daysSince: 0,
      daysLeft: 0,
      hoursLeft: 0,
      minutesLeft: 0,
      progress: 0.28,
    };
  }

  const hourMs = 3_600_000;
  const dayMs = 86_400_000;
  const diffMs = targetMs - now;
  if (diffMs <= 0) {
    const nowDate = new Date(now);
    const targetDate = new Date(targetMs);
    const nowDayStart = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
    ).getTime();
    const targetDayStart = new Date(
      targetDate.getFullYear(),
      targetDate.getMonth(),
      targetDate.getDate(),
    ).getTime();
    const daysSince = Math.max(
      0,
      Math.round((nowDayStart - targetDayStart) / dayMs),
    );
    return {
      hasGoal: true,
      isReached: true,
      isPast: daysSince >= 1,
      daysSince,
      daysLeft: 0,
      hoursLeft: 0,
      minutesLeft: 0,
      progress: 1,
    };
  }

  const daysLeft = Math.floor(diffMs / dayMs);
  const hoursLeft = Math.floor((diffMs % dayMs) / hourMs);
  const minutesLeft = Math.floor((diffMs % hourMs) / 60_000);
  const remainingDaysFloat = diffMs / dayMs;
  const progress = clamp(1 - remainingDaysFloat / HORIZON_DAYS, 0, 1);

  return {
    hasGoal: true,
    isReached: false,
    isPast: false,
    daysSince: 0,
    daysLeft,
    hoursLeft,
    minutesLeft,
    progress,
  };
}

export function computeSkyPalette(progress: number): SkyPalette {
  const p = clamp(progress, 0, 1);

  let lower = SKY_STOPS[0];
  let upper = SKY_STOPS[SKY_STOPS.length - 1];

  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    const curr = SKY_STOPS[i];
    const next = SKY_STOPS[i + 1];
    if (p >= curr.at && p <= next.at) {
      lower = curr;
      upper = next;
      break;
    }
  }

  const span = upper.at - lower.at || 1;
  const t = clamp((p - lower.at) / span, 0, 1);
  const stageLabel = t < 0.5 ? lower.stageLabel : upper.stageLabel;

  return {
    stageLabel,
    topColor: lerpRgb(lower.top, upper.top, t),
    midColor: lerpRgb(lower.mid, upper.mid, t),
    horizonColor: lerpRgb(lower.horizon, upper.horizon, t),
    glowColor: lerpRgba(lower.glow, upper.glow, t),
    starOpacity: Number(lerp(lower.starOpacity, upper.starOpacity, t).toFixed(2)),
    progress: p,
  };
}
