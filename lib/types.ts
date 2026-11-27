export type TimerPresetId = "pomodoro" | "deep-work" | "custom";

export type TimerPhase = "focus" | "break";

export type TimerStatus = "idle" | "running" | "paused";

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
}

export interface SubjectNote {
  /** Subject ID this note belongs to.
   *  Notes for deleted subjects are kept under their original ID. */
  subjectId: string;
  content: string;
  updatedAt: number;
}
