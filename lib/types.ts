export type TimerPresetId = "pomodoro" | "deep-work" | "custom";

export type TimerPhase = "focus" | "break";

export type TimerStatus = "idle" | "running" | "paused";

export type FocusTone = "gentle" | "strict" | "savage";

export interface SoundSettings {
  muted: boolean;
  volume: number;
}

export type MusicSource =
  | { type: "video"; videoId: string }
  | { type: "playlist"; playlistId: string };

export interface MusicSettings {
  source: MusicSource | null;
  volume: number;
  followTimer: boolean;
}

export type StudyThemeId = "night-sky" | "rainy-window" | "pixel-room";

export type StrictIdleThresholdMinutes = 2 | 5 | 10;

export interface StrictModeSettings {
  enabled: boolean;
  thresholdMinutes: StrictIdleThresholdMinutes;
}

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
  /** Stored once at save time so stats never recompute old sessions. */
  focusScore?: number;
  /** True when the session was scored under Strict mode. */
  strictMode?: boolean;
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

// PLANNER — local, deterministic study-plan types.
export interface PlannerExam {
  id: string;
  name: string;
  subjectId: string;
  /** Local calendar date in YYYY-MM-DD format. */
  date: string;
}

export interface PlannerTopic {
  name: string;
  /** Difficulty weight from 1 (lighter) to 5 (harder). */
  weight: number;
  /** Desired number of initial learning blocks before spaced revision. */
  estimatedBlocks: number;
}

export type PlannerWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface PlannerInput {
  exams: PlannerExam[];
  topicsByExam: Record<string, PlannerTopic[]>;
  /** Hours available on each local weekday (0 = Sunday). */
  availableHoursByWeekday: Partial<Record<PlannerWeekday, number>>;
  blockMinutes?: number;
  startDate: string;
  bufferDaysBeforeExam?: number;
  weakSubjectIds: string[];
}

export interface PlannerBlock {
  id: string;
  date: string;
  examId: string;
  subjectId: string;
  topic: string;
  kind: "learn" | "revise";
  done: boolean;
  /** Set by timer integration to prevent counting a session more than once. */
  completedBySessionId?: string;
}

export interface PlannerWarning {
  examId: string;
  subjectId: string;
  topic: string;
  kind: "learn" | "revise";
  count: number;
  reason: "invalid-input" | "capacity" | "no-study-days" | "buffer-capacity";
  message: string;
}

export interface StudyPlan {
  input: PlannerInput;
  blocks: PlannerBlock[];
  warnings: PlannerWarning[];
}

export interface PlannerExamDraft extends PlannerExam {
  syllabusText: string;
}

export interface PlannerWorkspace {
  version: 1;
  exams: PlannerExamDraft[];
  availableHoursByWeekday: Partial<Record<PlannerWeekday, number>>;
  blockMinutes: number;
  weakSubjectIds: string[];
  /** Extracted or manually adjusted topics, absent in Phase 2 saves. */
  topicsByExam?: Record<string, PlannerTopic[]>;
  plan: StudyPlan | null;
}
