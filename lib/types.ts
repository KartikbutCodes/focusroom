export type TimerPresetId = "pomodoro" | "deep-work" | "custom";

export type TimerPhase = "focus" | "break";

export type TimerStatus = "idle" | "running" | "paused";

export type FocusTone = "gentle" | "strict" | "savage";

export interface SoundSettings {
  muted: boolean;
  volume: number;
}

export type AmbientLayerId =
  | "rain"
  | "brownNoise"
  | "fireplace"
  | "wind"
  | "cafe";

export type AmbientLayerSettings = Record<AmbientLayerId, number>;

export interface AmbientSoundSettings {
  masterVolume: number;
  muted: boolean;
  autoStartWithFocus: boolean;
  layers: AmbientLayerSettings;
}

export type StudyThemeId = "night-sky" | "rainy-window" | "pixel-room";

export interface CustomDurations {
  focusMinutes: number;
  breakMinutes: number;
}

export interface PersistedTimerState {
  presetId: TimerPresetId;
  customDurations: CustomDurations;
  phase: TimerPhase;
  status: TimerStatus;
  /** Epoch timestamp (ms) when the current running segment began. */
  startedAt: number | null;
  /** Total duration (ms) of the active segment (remaining segment when resumed). */
  durationMs: number;
  /** Remaining duration (ms) saved at pause time. */
  remainingMsWhenPaused: number | null;
  /** Count of completed focus sessions in the current run. */
  completedFocusCount: number;
  /** Epoch timestamp (ms) when the current focus session originally started (before any pauses). */
  sessionStartedAt: number | null;
  /** Full planned duration (ms) of the current focus session. */
  sessionPlannedMs: number | null;
  /** Focused ms banked before the most recent pause, excluding paused intervals. */
  accumulatedFocusMs: number;
  /** Subject tagged when the current focus session began. */
  activeSubjectId: string | null;
  /** Number of times the user left during the current focus session. */
  distractions: number;
  /** Time spent away from the focused window during the current focus session. */
  awayMs: number;
  /** Time spent idle during the current focus session. */
  idleMs: number;
  /** Epoch timestamp (ms) when the current away interval began. */
  awayStartedAt: number | null;
  /** Epoch timestamp (ms) of the most recent user input during focus. */
  lastActivityAt: number | null;
  /** Optional intention for the current focus session. */
  sessionIntention?: string;
  /** Reading sessions track leaving the tab but do not infer idle time. */
  readingMode?: boolean;
}

export interface JoinedGroupSession {
  groupId: string;
  hostUserId?: string;
  nickname: string;
  hostPhaseStartedAt?: number;
  hostPhaseDurationMs?: number;
  hostBreakDurationMs?: number;
  originalTimerState: PersistedTimerState;
}

export interface ExamGoal {
  name: string;
  /** Local calendar date in YYYY-MM-DD format. */
  targetDate: string;
  /** Local 24h time in HH:mm format (defaults to 09:00). */
  targetTime: string;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface StudySession {
  id: string;
  subjectId: string;
  startedAt: number;
  endedAt: number;
  plannedMs: number;
  actualFocusedMs: number;
  completed: boolean;
  /** Missing on session records saved before distraction tracking was added. */
  distractions?: number;
  awayMs?: number;
  idleMs?: number;
  intention?: string;
  intentionResult?: "yes" | "partly" | "no";
  mode?: "reading";
}

export interface SubjectNote {
  /** Subject ID this note belongs to.
   *  Notes for deleted subjects are kept under their original ID. */
  subjectId: string;
  content: string;
  updatedAt: number;
}
