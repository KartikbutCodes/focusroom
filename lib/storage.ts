import { createInitialTimerState } from "./timer";
import type {
  ExamGoal,
  FocusTone,
  JoinedGroupSession,
  PersistedTimerState,
  SoundSettings,
  StrictModeSettings,
  StudySession,
  StudyThemeId,
  Subject,
  SubjectNote,
  PlannerWorkspace,
  PlannerInput,
  PlannerBlock,
  PlannerWarning,
  PlannerTopic,
  StudyPlan,
  MusicSettings,
  MusicSource,
} from "./types";
import type { BadgeId } from "./progress";
import type { BackupData } from "./backup";

/**
 * Single storage abstraction for Focusroom.
 * All browser persistence goes through this module so localStorage can be
 * replaced with an API/database client later without touching UI components.
 * Uses cached snapshots + listeners so React can subscribe via useSyncExternalStore.
 */
const STORAGE_KEYS = {
  timer: "focusroom:v1:timer",
  exam: "focusroom:v1:exam",
  subjects: "focusroom:v1:subjects",
  selectedSubjectId: "focusroom:v1:selected-subject",
  sessions: "focusroom:v1:sessions",
  /** Notes stored as a JSON record keyed by subjectId. */
  notes: "focusroom:v1:notes",
  tone: "focusroom:v1:tone",
  soundSettings: "focusroom:v1:sound-settings",
  activeGroupId: "focusroom:v1:active-group",
  shareSubjectWithGroup: "focusroom:v1:share-subject-with-group",
  joinedGroupSession: "focusroom:v1:joined-group-session",
  defaultSubjectCreated: "focusroom:v1:default-subject-created",
  dailyGoalMinutes: "focusroom:v1:daily-goal-minutes",
  keepScreenAwake: "focusroom:v1:keep-screen-awake",
  studyTheme: "focusroom:v1:study-theme",
  badgeTitle: "focusroom:v1:badge-title",
  mutedMemberIds: "focusroom:v1:muted-members",
  strictMode: "focusroom:v1:strict-mode",
  planner: "focusroom:v1:planner",
  music: "focusroom:v1:music",
} as const;

const DEFAULT_TONE: FocusTone = "gentle";
const DEFAULT_SOUND_SETTINGS: SoundSettings = { muted: false, volume: 0.15 };
const DEFAULT_MUSIC_SETTINGS: MusicSettings = {
  source: null,
  volume: 0.3,
  followTimer: true,
};
const DEFAULT_STRICT_MODE: StrictModeSettings = {
  enabled: false,
  thresholdMinutes: 5,
};
const DEFAULT_DAILY_GOAL_MINUTES = 120;
const DEFAULT_STUDY_THEME: StudyThemeId = "night-sky";
const DEFAULT_TIMER_SNAPSHOT: PersistedTimerState = createInitialTimerState();
const EMPTY_SUBJECTS: Subject[] = [];
const EMPTY_SESSIONS: StudySession[] = [];
const EMPTY_NOTES: Record<string, SubjectNote> = {};
const EMPTY_MUTED_MEMBERS: string[] = [];

type Listener = () => void;

const timerListeners = new Set<Listener>();
const examListeners = new Set<Listener>();
const subjectsListeners = new Set<Listener>();
const selectedSubjectListeners = new Set<Listener>();
const sessionsListeners = new Set<Listener>();
const notesListeners = new Set<Listener>();
const toneListeners = new Set<Listener>();
const soundSettingsListeners = new Set<Listener>();
const activeGroupListeners = new Set<Listener>();
const shareSubjectListeners = new Set<Listener>();
const joinedGroupSessionListeners = new Set<Listener>();
const mutedMembersListeners = new Set<Listener>();
const strictModeListeners = new Set<Listener>();
const dailyGoalListeners = new Set<Listener>();
const wakeLockSettingListeners = new Set<Listener>();
const studyThemeListeners = new Set<Listener>();
const badgeTitleListeners = new Set<Listener>();
const plannerListeners = new Set<Listener>();
const musicListeners = new Set<Listener>();

let timerCache: PersistedTimerState | undefined;
let examCache: ExamGoal | null | undefined;
let subjectsCache: Subject[] | undefined;
let selectedSubjectCache: string | null | undefined;
let sessionsCache: StudySession[] | undefined;
/** Cache for all notes: a plain object keyed by subjectId. */
let notesCache: Record<string, SubjectNote> | undefined;
let toneCache: FocusTone | undefined;
let soundSettingsCache: SoundSettings | undefined;
let activeGroupCache: string | null | undefined;
let shareSubjectCache: boolean | undefined;
let joinedGroupSessionCache: JoinedGroupSession | null | undefined;
let mutedMembersCache: string[] | undefined;
let strictModeCache: StrictModeSettings | undefined;
let dailyGoalCache: number | undefined;
let wakeLockSettingCache: boolean | undefined;
let studyThemeCache: StudyThemeId | undefined;
let badgeTitleCache: BadgeId | null | undefined;
let plannerCache: PlannerWorkspace | null | undefined;
let musicCache: MusicSettings | undefined;
let storageEventBound = false;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback RFC 4122 v4 UUID for non-secure HTTP contexts (e.g. LAN dev).
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
}

function ensureStorageListener(): void {
  if (!isBrowser() || storageEventBound) return;
  storageEventBound = true;
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEYS.timer) {
      timerCache = undefined;
      timerListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.exam) {
      examCache = undefined;
      examListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.subjects) {
      subjectsCache = undefined;
      subjectsListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.selectedSubjectId) {
      selectedSubjectCache = undefined;
      selectedSubjectListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.sessions) {
      sessionsCache = undefined;
      sessionsListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.notes) {
      notesCache = undefined;
      notesListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.tone) {
      toneCache = undefined;
      toneListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.soundSettings) {
      soundSettingsCache = undefined;
      soundSettingsListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.activeGroupId) {
      activeGroupCache = undefined;
      activeGroupListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.shareSubjectWithGroup) {
      shareSubjectCache = undefined;
      shareSubjectListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.joinedGroupSession) {
      joinedGroupSessionCache = undefined;
      joinedGroupSessionListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.dailyGoalMinutes) {
      dailyGoalCache = undefined;
      dailyGoalListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.keepScreenAwake) {
      wakeLockSettingCache = undefined;
      wakeLockSettingListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.studyTheme) {
      studyThemeCache = undefined;
      studyThemeListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.badgeTitle) {
      badgeTitleCache = undefined;
      badgeTitleListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.mutedMemberIds) {
      mutedMembersCache = undefined;
      mutedMembersListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.strictMode) {
      strictModeCache = undefined;
      strictModeListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.planner) {
      plannerCache = undefined;
      plannerListeners.forEach((listener) => listener());
    } else if (event.key === STORAGE_KEYS.music) {
      musicCache = undefined;
      musicListeners.forEach((listener) => listener());
    }
  });
}

function readJson<T>(key: string): T | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private browsing errors so the timer keeps working.
    // Notes-specific write failures surface a thrown error so the editor can
    // display a user-facing message; see writeNoteContent below.
  }
}

function removeKey(key: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors.
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function normalizeStoredId(value: unknown, maxLength = 128): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  return trimmed;
}

function normalizeExamGoal(raw: unknown): ExamGoal | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.name !== "string" ||
    typeof raw.targetDate !== "string" ||
    typeof raw.targetTime !== "string"
  ) {
    return null;
  }
  const name = raw.name.trim().slice(0, 60);
  if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(raw.targetDate)) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.targetTime)) return null;
  return { name, targetDate: raw.targetDate, targetTime: raw.targetTime };
}

function normalizeSubject(raw: unknown): Subject | null {
  if (!isPlainObject(raw)) return null;
  const id = normalizeStoredId(raw.id);
  if (!id || typeof raw.name !== "string" || typeof raw.color !== "string") {
    return null;
  }
  const name = raw.name.trim().slice(0, 80);
  if (!name) return null;
  const color = /^#[\da-f]{6}$/i.test(raw.color) ? raw.color : "#818cf8";
  const createdAt = isFiniteNonNegative(raw.createdAt) ? raw.createdAt : 0;
  return { id, name, color, createdAt };
}

function normalizeSession(raw: unknown): StudySession | null {
  if (!isPlainObject(raw)) return null;
  const id = normalizeStoredId(raw.id);
  const subjectId = normalizeStoredId(raw.subjectId);
  if (
    !id ||
    !subjectId ||
    !isFiniteNonNegative(raw.startedAt) ||
    !isFiniteNonNegative(raw.endedAt) ||
    !isFiniteNonNegative(raw.plannedMs) ||
    !isFiniteNonNegative(raw.actualFocusedMs) ||
    typeof raw.completed !== "boolean"
  ) {
    return null;
  }
  const clean: StudySession = {
    id,
    subjectId,
    startedAt: raw.startedAt,
    endedAt: Math.max(raw.startedAt, raw.endedAt),
    plannedMs: raw.plannedMs,
    actualFocusedMs: raw.actualFocusedMs,
    completed: raw.completed,
  };
  if (isFiniteNonNegative(raw.distractions)) clean.distractions = Math.floor(raw.distractions);
  if (isFiniteNonNegative(raw.awayMs)) clean.awayMs = raw.awayMs;
  if (isFiniteNonNegative(raw.idleMs)) clean.idleMs = raw.idleMs;
  if (isFiniteNonNegative(raw.focusScore) && raw.focusScore <= 100) {
    clean.focusScore = Math.round(raw.focusScore);
  }
  if (typeof raw.strictMode === "boolean") clean.strictMode = raw.strictMode;
  if (typeof raw.intention === "string" && raw.intention.length <= 2_000) {
    clean.intention = raw.intention;
  }
  if (raw.intentionResult === "yes" || raw.intentionResult === "partly" || raw.intentionResult === "no") {
    clean.intentionResult = raw.intentionResult;
  }
  if (raw.mode === "reading") clean.mode = "reading";
  return clean;
}

function normalizeNotesRecord(raw: unknown): Record<string, SubjectNote> {
  if (!isPlainObject(raw)) return EMPTY_NOTES;
  const clean: Record<string, SubjectNote> = {};
  for (const [key, value] of Object.entries(raw)) {
    const id = normalizeStoredId(key);
    if (!id || !isPlainObject(value) || typeof value.content !== "string") continue;
    clean[id] = {
      subjectId: id,
      content: value.content.slice(0, 500_000),
      updatedAt: isFiniteNonNegative(value.updatedAt) ? value.updatedAt : 0,
    };
  }
  return clean;
}

function normalizeTimerState(raw: unknown): PersistedTimerState {
  if (!isPlainObject(raw)) return DEFAULT_TIMER_SNAPSHOT;
  const presetId =
    raw.presetId === "pomodoro" ||
    raw.presetId === "deep-work" ||
    raw.presetId === "custom"
      ? raw.presetId
      : DEFAULT_TIMER_SNAPSHOT.presetId;
  const phase =
    raw.phase === "focus" || raw.phase === "break"
      ? raw.phase
      : DEFAULT_TIMER_SNAPSHOT.phase;
  const status =
    raw.status === "idle" || raw.status === "running" || raw.status === "paused"
      ? raw.status
      : DEFAULT_TIMER_SNAPSHOT.status;
  const rawCustom = isPlainObject(raw.customDurations) ? raw.customDurations : null;
  const customDurations = {
    focusMinutes:
      rawCustom && isFiniteNonNegative(rawCustom.focusMinutes)
        ? Math.min(180, Math.max(1, Math.round(rawCustom.focusMinutes)))
        : DEFAULT_TIMER_SNAPSHOT.customDurations.focusMinutes,
    breakMinutes:
      rawCustom && isFiniteNonNegative(rawCustom.breakMinutes)
        ? Math.min(60, Math.max(1, Math.round(rawCustom.breakMinutes)))
        : DEFAULT_TIMER_SNAPSHOT.customDurations.breakMinutes,
  };

  return {
    presetId,
    customDurations,
    phase,
    status,
    startedAt: isFiniteNonNegative(raw.startedAt) ? raw.startedAt : null,
    durationMs: isFiniteNonNegative(raw.durationMs)
      ? raw.durationMs
      : DEFAULT_TIMER_SNAPSHOT.durationMs,
    remainingMsWhenPaused: isFiniteNonNegative(raw.remainingMsWhenPaused)
      ? raw.remainingMsWhenPaused
      : null,
    completedFocusCount: isFiniteNonNegative(raw.completedFocusCount)
      ? Math.floor(raw.completedFocusCount)
      : 0,
    sessionStartedAt: isFiniteNonNegative(raw.sessionStartedAt)
      ? raw.sessionStartedAt
      : null,
    sessionPlannedMs: isFiniteNonNegative(raw.sessionPlannedMs)
      ? raw.sessionPlannedMs
      : null,
    accumulatedFocusMs: isFiniteNonNegative(raw.accumulatedFocusMs)
      ? raw.accumulatedFocusMs
      : 0,
    activeSubjectId: normalizeStoredId(raw.activeSubjectId),
    distractions: isFiniteNonNegative(raw.distractions)
      ? Math.floor(raw.distractions)
      : 0,
    awayMs: isFiniteNonNegative(raw.awayMs) ? raw.awayMs : 0,
    idleMs: isFiniteNonNegative(raw.idleMs) ? raw.idleMs : 0,
    awayStartedAt: isFiniteNonNegative(raw.awayStartedAt)
      ? raw.awayStartedAt
      : null,
    lastActivityAt: isFiniteNonNegative(raw.lastActivityAt)
      ? raw.lastActivityAt
      : null,
    sessionIntention:
      typeof raw.sessionIntention === "string"
        ? raw.sessionIntention.slice(0, 2_000)
        : undefined,
  };
}

function normalizeJoinedGroupSession(raw: unknown): JoinedGroupSession | null {
  if (!isPlainObject(raw)) return null;
  const groupId = normalizeStoredId(raw.groupId);
  if (!groupId || typeof raw.nickname !== "string") return null;
  const nickname = raw.nickname.trim().slice(0, 40);
  if (!nickname) return null;
  const clean: JoinedGroupSession = {
    groupId,
    nickname,
    originalTimerState: normalizeTimerState(raw.originalTimerState),
  };
  const hostUserId = normalizeStoredId(raw.hostUserId);
  if (hostUserId) clean.hostUserId = hostUserId;
  if (isFiniteNonNegative(raw.hostPhaseStartedAt)) {
    clean.hostPhaseStartedAt = raw.hostPhaseStartedAt;
  }
  if (isFiniteNonNegative(raw.hostPhaseDurationMs)) {
    clean.hostPhaseDurationMs = raw.hostPhaseDurationMs;
  }
  if (isFiniteNonNegative(raw.hostBreakDurationMs)) {
    clean.hostBreakDurationMs = raw.hostBreakDurationMs;
  }
  return clean;
}

// --- Timer ---

export function subscribeTimer(listener: Listener): () => void {
  ensureStorageListener();
  timerListeners.add(listener);
  return () => {
    timerListeners.delete(listener);
  };
}

export function getTimerSnapshot(): PersistedTimerState {
  if (timerCache === undefined) {
    timerCache = normalizeTimerState(
      readJson<Partial<PersistedTimerState>>(STORAGE_KEYS.timer),
    );
  }
  return timerCache;
}

export function getServerTimerSnapshot(): PersistedTimerState {
  return DEFAULT_TIMER_SNAPSHOT;
}

export function saveTimerState(state: PersistedTimerState): void {
  timerCache = state;
  writeJson(STORAGE_KEYS.timer, state);
  timerListeners.forEach((listener) => listener());
}

export function clearTimerState(): void {
  timerCache = DEFAULT_TIMER_SNAPSHOT;
  removeKey(STORAGE_KEYS.timer);
  timerListeners.forEach((listener) => listener());
}

// --- Exam Goal ---

export function subscribeExam(listener: Listener): () => void {
  ensureStorageListener();
  examListeners.add(listener);
  return () => {
    examListeners.delete(listener);
  };
}

export function getExamSnapshot(): ExamGoal | null {
  if (examCache === undefined) {
    examCache = normalizeExamGoal(readJson<unknown>(STORAGE_KEYS.exam));
  }
  return examCache;
}

export function getServerExamSnapshot(): ExamGoal | null {
  return null;
}

export function saveExamGoal(goal: ExamGoal): void {
  examCache = goal;
  writeJson(STORAGE_KEYS.exam, goal);
  examListeners.forEach((listener) => listener());
}

export function clearExamGoal(): void {
  examCache = null;
  removeKey(STORAGE_KEYS.exam);
  examListeners.forEach((listener) => listener());
}

// --- Subjects ---

export function subscribeSubjects(listener: Listener): () => void {
  ensureStorageListener();
  subjectsListeners.add(listener);
  return () => {
    subjectsListeners.delete(listener);
  };
}

export function getSubjectsSnapshot(): Subject[] {
  if (subjectsCache === undefined) {
    const parsed = readJson<unknown>(STORAGE_KEYS.subjects);
    subjectsCache = Array.isArray(parsed)
      ? parsed.map(normalizeSubject).filter((s): s is Subject => s !== null)
      : EMPTY_SUBJECTS;
  }
  return subjectsCache;
}

export function getServerSubjectsSnapshot(): Subject[] {
  return EMPTY_SUBJECTS;
}

function saveSubjects(subjects: Subject[]): void {
  subjectsCache = subjects;
  writeJson(STORAGE_KEYS.subjects, subjects);
  subjectsListeners.forEach((listener) => listener());
}

export function createSubject(name: string, color: string): Subject {
  const newSubject: Subject = {
    id: generateId(),
    name: name.trim(),
    color,
    createdAt: Date.now(),
  };
  const next = [...getSubjectsSnapshot(), newSubject];
  saveSubjects(next);
  setSelectedSubjectId(newSubject.id);
  writeJson(STORAGE_KEYS.defaultSubjectCreated, true);
  return newSubject;
}

export function ensureDefaultSubject(): void {
  if (!isBrowser()) return;
  if (readJson<boolean>(STORAGE_KEYS.defaultSubjectCreated) === true) return;

  if (getSubjectsSnapshot().length > 0 || getSessionsSnapshot().length > 0) return;

  const general: Subject = {
    id: generateId(),
    name: "General",
    color: "#34d399",
    createdAt: Date.now(),
  };
  saveSubjects([general]);
  setSelectedSubjectId(general.id);
  writeJson(STORAGE_KEYS.defaultSubjectCreated, true);
}

export function updateSubject(
  id: string,
  patch: { name?: string; color?: string },
): void {
  const next = getSubjectsSnapshot().map((subject) =>
    subject.id === id
      ? {
          ...subject,
          name: patch.name !== undefined ? patch.name.trim() : subject.name,
          color: patch.color !== undefined ? patch.color : subject.color,
        }
      : subject,
  );
  saveSubjects(next);
}

/**
 * Deletes a subject without removing past study sessions;
 * orphaned sessions stay intact and render as "Deleted subject".
 */
export function deleteSubject(id: string): void {
  writeJson(STORAGE_KEYS.defaultSubjectCreated, true);
  const remaining = getSubjectsSnapshot().filter((s) => s.id !== id);
  saveSubjects(remaining);
  if (getSelectedSubjectSnapshot() === id) {
    setSelectedSubjectId(remaining[0]?.id ?? null);
  }
}

// --- Selected Subject ---

export function subscribeSelectedSubject(listener: Listener): () => void {
  ensureStorageListener();
  selectedSubjectListeners.add(listener);
  return () => {
    selectedSubjectListeners.delete(listener);
  };
}

export function getSelectedSubjectSnapshot(): string | null {
  if (selectedSubjectCache === undefined) {
    selectedSubjectCache = normalizeStoredId(
      readJson<unknown>(STORAGE_KEYS.selectedSubjectId),
    );
  }
  return selectedSubjectCache;
}

export function getServerSelectedSubjectSnapshot(): string | null {
  return null;
}

export function setSelectedSubjectId(id: string | null): void {
  selectedSubjectCache = id;
  if (id === null) {
    removeKey(STORAGE_KEYS.selectedSubjectId);
  } else {
    writeJson(STORAGE_KEYS.selectedSubjectId, id);
  }
  selectedSubjectListeners.forEach((listener) => listener());
}

// --- Sessions ---

export function subscribeSessions(listener: Listener): () => void {
  ensureStorageListener();
  sessionsListeners.add(listener);
  return () => {
    sessionsListeners.delete(listener);
  };
}

export function getSessionsSnapshot(): StudySession[] {
  if (sessionsCache === undefined) {
    const parsed = readJson<unknown>(STORAGE_KEYS.sessions);
    sessionsCache = Array.isArray(parsed)
      ? parsed.map(normalizeSession).filter((s): s is StudySession => s !== null)
      : EMPTY_SESSIONS;
  }
  return sessionsCache;
}

export function getServerSessionsSnapshot(): StudySession[] {
  return EMPTY_SESSIONS;
}

export function appendSessions(
  inputs: Omit<StudySession, "id">[],
): StudySession[] {
  if (inputs.length === 0) return [];
  const created: StudySession[] = inputs.map((item) => ({
    ...item,
    id: generateId(),
  }));
  const next = [...getSessionsSnapshot(), ...created];
  sessionsCache = next;
  writeJson(STORAGE_KEYS.sessions, next);
  sessionsListeners.forEach((listener) => listener());
  return created;
}

export function updateStudySession(
  id: string,
  patch: Pick<StudySession, "intentionResult">,
): void {
  const current = getSessionsSnapshot();
  const index = current.findIndex((session) => session.id === id);
  if (index < 0) return;

  const next = current.map((session, sessionIndex) =>
    sessionIndex === index ? { ...session, ...patch } : session,
  );
  sessionsCache = next;
  writeJson(STORAGE_KEYS.sessions, next);
  sessionsListeners.forEach((listener) => listener());
}

// --- Study quality-of-life settings ---

export function subscribeDailyGoal(listener: Listener): () => void {
  ensureStorageListener();
  dailyGoalListeners.add(listener);
  return () => {
    dailyGoalListeners.delete(listener);
  };
}

export function getDailyGoalMinutesSnapshot(): number {
  if (dailyGoalCache === undefined) {
    const stored = readJson<unknown>(STORAGE_KEYS.dailyGoalMinutes);
    dailyGoalCache =
      typeof stored === "number" && Number.isFinite(stored)
        ? Math.min(1440, Math.max(1, Math.round(stored)))
        : DEFAULT_DAILY_GOAL_MINUTES;
  }
  return dailyGoalCache;
}

export function getServerDailyGoalMinutesSnapshot(): number {
  return DEFAULT_DAILY_GOAL_MINUTES;
}

export function saveDailyGoalMinutes(minutes: number): void {
  dailyGoalCache = Number.isFinite(minutes)
    ? Math.min(1440, Math.max(1, Math.round(minutes)))
    : DEFAULT_DAILY_GOAL_MINUTES;
  writeJson(STORAGE_KEYS.dailyGoalMinutes, dailyGoalCache);
  dailyGoalListeners.forEach((listener) => listener());
}

export function subscribeWakeLockSetting(listener: Listener): () => void {
  ensureStorageListener();
  wakeLockSettingListeners.add(listener);
  return () => {
    wakeLockSettingListeners.delete(listener);
  };
}

export function getWakeLockSettingSnapshot(): boolean {
  if (wakeLockSettingCache === undefined) {
    const stored = readJson<unknown>(STORAGE_KEYS.keepScreenAwake);
    wakeLockSettingCache = typeof stored === "boolean" ? stored : true;
  }
  return wakeLockSettingCache;
}

export function getServerWakeLockSettingSnapshot(): boolean {
  return true;
}

export function saveWakeLockSetting(enabled: boolean): void {
  wakeLockSettingCache = enabled;
  writeJson(STORAGE_KEYS.keepScreenAwake, enabled);
  wakeLockSettingListeners.forEach((listener) => listener());
}

// --- Notes ---

export function subscribeNotes(listener: Listener): () => void {
  ensureStorageListener();
  notesListeners.add(listener);
  return () => {
    notesListeners.delete(listener);
  };
}

function getAllNotesRecord(): Record<string, SubjectNote> {
  if (notesCache === undefined) {
    notesCache = normalizeNotesRecord(readJson<unknown>(STORAGE_KEYS.notes));
  }
  return notesCache;
}

export function getNotesSnapshot(): Record<string, SubjectNote> {
  return getAllNotesRecord();
}

export function getServerNotesSnapshot(): Record<string, SubjectNote> {
  return EMPTY_NOTES;
}

// --- Focus Message Tone ---

function isFocusTone(value: unknown): value is FocusTone {
  return value === "gentle" || value === "strict" || value === "savage";
}

export function subscribeTone(listener: Listener): () => void {
  ensureStorageListener();
  toneListeners.add(listener);
  return () => {
    toneListeners.delete(listener);
  };
}

export function getToneSnapshot(): FocusTone {
  if (toneCache === undefined) {
    const storedTone = readJson<unknown>(STORAGE_KEYS.tone);
    toneCache = isFocusTone(storedTone) ? storedTone : DEFAULT_TONE;
  }
  return toneCache;
}

export function getServerToneSnapshot(): FocusTone {
  return DEFAULT_TONE;
}

export function saveTone(tone: FocusTone): void {
  toneCache = tone;
  writeJson(STORAGE_KEYS.tone, tone);
  toneListeners.forEach((listener) => listener());
}

// --- Sound Settings ---

function normalizeSoundSettings(
  value: Partial<SoundSettings> | null,
): SoundSettings {
  return {
    muted:
      typeof value?.muted === "boolean"
        ? value.muted
        : DEFAULT_SOUND_SETTINGS.muted,
    volume:
      typeof value?.volume === "number" && Number.isFinite(value.volume)
        ? Math.min(1, Math.max(0, value.volume))
        : DEFAULT_SOUND_SETTINGS.volume,
  };
}

export function subscribeSoundSettings(listener: Listener): () => void {
  ensureStorageListener();
  soundSettingsListeners.add(listener);
  return () => {
    soundSettingsListeners.delete(listener);
  };
}

export function getSoundSettingsSnapshot(): SoundSettings {
  if (soundSettingsCache === undefined) {
    soundSettingsCache = normalizeSoundSettings(
      readJson<Partial<SoundSettings>>(STORAGE_KEYS.soundSettings),
    );
  }
  return soundSettingsCache;
}

export function getServerSoundSettingsSnapshot(): SoundSettings {
  return DEFAULT_SOUND_SETTINGS;
}

export function saveSoundSettings(settings: SoundSettings): void {
  soundSettingsCache = normalizeSoundSettings(settings);
  writeJson(STORAGE_KEYS.soundSettings, soundSettingsCache);
  soundSettingsListeners.forEach((listener) => listener());
}

function normalizeMusicSource(value: unknown): MusicSource | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  if (
    source.type === "video" &&
    typeof source.videoId === "string" &&
    /^[A-Za-z0-9_-]{11}$/.test(source.videoId)
  ) {
    return { type: "video", videoId: source.videoId };
  }
  if (
    source.type === "playlist" &&
    typeof source.playlistId === "string" &&
    /^[A-Za-z0-9_-]{1,128}$/.test(source.playlistId)
  ) {
    return { type: "playlist", playlistId: source.playlistId };
  }
  return null;
}

function normalizeMusicSettings(value: unknown): MusicSettings {
  const settings =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  return {
    source: normalizeMusicSource(settings.source),
    volume:
      typeof settings.volume === "number" && Number.isFinite(settings.volume)
        ? Math.min(1, Math.max(0, settings.volume))
        : DEFAULT_MUSIC_SETTINGS.volume,
    followTimer:
      typeof settings.followTimer === "boolean"
        ? settings.followTimer
        : DEFAULT_MUSIC_SETTINGS.followTimer,
  };
}

export function subscribeMusic(listener: Listener): () => void {
  ensureStorageListener();
  musicListeners.add(listener);
  return () => musicListeners.delete(listener);
}

export function getMusicSettingsSnapshot(): MusicSettings {
  if (musicCache === undefined) {
    musicCache = normalizeMusicSettings(readJson<unknown>(STORAGE_KEYS.music));
  }
  return musicCache;
}

export function getServerMusicSettingsSnapshot(): MusicSettings {
  return DEFAULT_MUSIC_SETTINGS;
}

export function saveMusicSettings(settings: MusicSettings): void {
  musicCache = normalizeMusicSettings(settings);
  writeJson(STORAGE_KEYS.music, musicCache);
  musicListeners.forEach((listener) => listener());
}

function isStudyTheme(value: unknown): value is StudyThemeId {
  return (
    value === "night-sky" ||
    value === "rainy-window" ||
    value === "pixel-room"
  );
}

export function subscribeStudyTheme(listener: Listener): () => void {
  ensureStorageListener();
  studyThemeListeners.add(listener);
  return () => {
    studyThemeListeners.delete(listener);
  };
}

export function getStudyThemeSnapshot(): StudyThemeId {
  if (studyThemeCache === undefined) {
    const stored = readJson<unknown>(STORAGE_KEYS.studyTheme);
    studyThemeCache = isStudyTheme(stored) ? stored : DEFAULT_STUDY_THEME;
  }
  return studyThemeCache;
}

export function getServerStudyThemeSnapshot(): StudyThemeId {
  return DEFAULT_STUDY_THEME;
}

export function saveStudyTheme(theme: StudyThemeId): void {
  studyThemeCache = isStudyTheme(theme) ? theme : DEFAULT_STUDY_THEME;
  writeJson(STORAGE_KEYS.studyTheme, studyThemeCache);
  studyThemeListeners.forEach((listener) => listener());
}

// --- Local badge title ---

const BADGE_TITLE_IDS: BadgeId[] = [
  "first-session", "streak-3", "streak-7", "streak-30", "hours-10",
  "hours-50", "night-owl", "early-bird", "steady-focus",
];

export function subscribeBadgeTitle(listener: Listener): () => void {
  ensureStorageListener();
  badgeTitleListeners.add(listener);
  return () => badgeTitleListeners.delete(listener);
}

export function getBadgeTitleSnapshot(): BadgeId | null {
  if (badgeTitleCache === undefined) {
    const stored = readJson<unknown>(STORAGE_KEYS.badgeTitle);
    badgeTitleCache = BADGE_TITLE_IDS.includes(stored as BadgeId)
      ? (stored as BadgeId)
      : null;
  }
  return badgeTitleCache;
}

export function getServerBadgeTitleSnapshot(): BadgeId | null {
  return null;
}

export function saveBadgeTitle(title: BadgeId | null): void {
  badgeTitleCache = BADGE_TITLE_IDS.includes(title as BadgeId) ? title : null;
  if (badgeTitleCache === null) removeKey(STORAGE_KEYS.badgeTitle);
  else writeJson(STORAGE_KEYS.badgeTitle, badgeTitleCache);
  badgeTitleListeners.forEach((listener) => listener());
}

// --- Active Group ---

export function subscribeActiveGroup(listener: Listener): () => void {
  ensureStorageListener();
  activeGroupListeners.add(listener);
  return () => {
    activeGroupListeners.delete(listener);
  };
}

export function getActiveGroupSnapshot(): string | null {
  if (activeGroupCache === undefined) {
    activeGroupCache = normalizeStoredId(
      readJson<unknown>(STORAGE_KEYS.activeGroupId),
    );
  }
  return activeGroupCache;
}

export function getServerActiveGroupSnapshot(): string | null {
  return null;
}

export function setActiveGroupId(id: string | null): void {
  activeGroupCache = id;
  if (id === null) {
    removeKey(STORAGE_KEYS.activeGroupId);
  } else {
    writeJson(STORAGE_KEYS.activeGroupId, id);
  }
  activeGroupListeners.forEach((listener) => listener());
}

// --- Group Subject Sharing ---

export function subscribeShareSubjectWithGroup(
  listener: Listener,
): () => void {
  ensureStorageListener();
  shareSubjectListeners.add(listener);
  return () => {
    shareSubjectListeners.delete(listener);
  };
}

export function getShareSubjectWithGroupSnapshot(): boolean {
  if (shareSubjectCache === undefined) {
    shareSubjectCache =
      readJson<boolean>(STORAGE_KEYS.shareSubjectWithGroup) === true;
  }
  return shareSubjectCache;
}

export function getServerShareSubjectWithGroupSnapshot(): boolean {
  return false;
}

export function setShareSubjectWithGroup(value: boolean): void {
  shareSubjectCache = value;
  writeJson(STORAGE_KEYS.shareSubjectWithGroup, value);
  shareSubjectListeners.forEach((listener) => listener());
}

// --- Joined Group Session ---

export function subscribeJoinedGroupSession(listener: Listener): () => void {
  ensureStorageListener();
  joinedGroupSessionListeners.add(listener);
  return () => {
    joinedGroupSessionListeners.delete(listener);
  };
}

export function getJoinedGroupSessionSnapshot(): JoinedGroupSession | null {
  if (joinedGroupSessionCache === undefined) {
    joinedGroupSessionCache = normalizeJoinedGroupSession(
      readJson<unknown>(STORAGE_KEYS.joinedGroupSession),
    );
  }
  return joinedGroupSessionCache;
}

export function getServerJoinedGroupSessionSnapshot(): JoinedGroupSession | null {
  return null;
}

export function startJoinedGroupSession(
  groupId: string,
  nickname: string,
  timerState: PersistedTimerState,
  hostDetails?: {
    hostUserId: string;
    hostPhaseStartedAt: number;
    hostPhaseDurationMs: number;
    hostBreakDurationMs?: number;
  },
): void {
  joinedGroupSessionCache = {
    groupId,
    hostUserId: hostDetails?.hostUserId,
    nickname,
    hostPhaseStartedAt: hostDetails?.hostPhaseStartedAt,
    hostPhaseDurationMs: hostDetails?.hostPhaseDurationMs,
    hostBreakDurationMs: hostDetails?.hostBreakDurationMs,
    originalTimerState: getTimerSnapshot(),
  };
  writeJson(STORAGE_KEYS.joinedGroupSession, joinedGroupSessionCache);
  joinedGroupSessionListeners.forEach((listener) => listener());
  saveTimerState(timerState);
}

export function leaveJoinedGroupSession(): void {
  const joined = getJoinedGroupSessionSnapshot();
  if (!joined) return;
  joinedGroupSessionCache = null;
  removeKey(STORAGE_KEYS.joinedGroupSession);
  joinedGroupSessionListeners.forEach((listener) => listener());
  saveTimerState(joined.originalTimerState);
}

/**
 * Clears the joined-session link without resetting the running timer,
 * so the user's own timer continues if the host's session ended.
 */
export function detachJoinedGroupSession(): void {
  const joined = getJoinedGroupSessionSnapshot();
  if (!joined) return;
  joinedGroupSessionCache = null;
  removeKey(STORAGE_KEYS.joinedGroupSession);
  joinedGroupSessionListeners.forEach((listener) => listener());
}

// --- Muted Group Members (local-only) ---

function normalizeMutedMembers(raw: unknown): string[] {
  if (!Array.isArray(raw)) return EMPTY_MUTED_MEMBERS;
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of raw) {
    const id = normalizeStoredId(item);
    if (id && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
      if (clean.length >= 500) break;
    }
  }
  return clean;
}

export function subscribeMutedMembers(listener: Listener): () => void {
  ensureStorageListener();
  mutedMembersListeners.add(listener);
  return () => {
    mutedMembersListeners.delete(listener);
  };
}

export function getMutedMembersSnapshot(): string[] {
  if (mutedMembersCache === undefined) {
    mutedMembersCache = normalizeMutedMembers(
      readJson<unknown>(STORAGE_KEYS.mutedMemberIds),
    );
  }
  return mutedMembersCache;
}

export function getServerMutedMembersSnapshot(): string[] {
  return EMPTY_MUTED_MEMBERS;
}

export function setMemberMuted(userId: string, muted: boolean): void {
  const cleanId = normalizeStoredId(userId);
  if (!cleanId) return;
  const current = getMutedMembersSnapshot();
  const exists = current.includes(cleanId);
  if (muted && exists) return;
  if (!muted && !exists) return;
  const next = muted
    ? [...current, cleanId].slice(0, 500)
    : current.filter((id) => id !== cleanId);
  mutedMembersCache = next;
  writeJson(STORAGE_KEYS.mutedMemberIds, next);
  mutedMembersListeners.forEach((listener) => listener());
}

export function toggleMutedMember(userId: string): boolean {
  const cleanId = normalizeStoredId(userId);
  if (!cleanId) return false;
  const nextMuted = !getMutedMembersSnapshot().includes(cleanId);
  setMemberMuted(cleanId, nextMuted);
  return nextMuted;
}

// --- Strict Mode Settings ---

function normalizeStrictModeSettings(raw: unknown): StrictModeSettings {
  if (!isPlainObject(raw)) return DEFAULT_STRICT_MODE;
  const threshold =
    raw.thresholdMinutes === 2 ||
    raw.thresholdMinutes === 5 ||
    raw.thresholdMinutes === 10
      ? raw.thresholdMinutes
      : DEFAULT_STRICT_MODE.thresholdMinutes;
  return {
    enabled: raw.enabled === true,
    thresholdMinutes: threshold,
  };
}

export function subscribeStrictMode(listener: Listener): () => void {
  ensureStorageListener();
  strictModeListeners.add(listener);
  return () => {
    strictModeListeners.delete(listener);
  };
}

export function getStrictModeSnapshot(): StrictModeSettings {
  if (strictModeCache === undefined) {
    strictModeCache = normalizeStrictModeSettings(
      readJson<unknown>(STORAGE_KEYS.strictMode),
    );
  }
  return strictModeCache;
}

export function getServerStrictModeSnapshot(): StrictModeSettings {
  return DEFAULT_STRICT_MODE;
}

export function saveStrictModeSettings(settings: StrictModeSettings): void {
  const clean = normalizeStrictModeSettings(settings);
  strictModeCache = clean;
  writeJson(STORAGE_KEYS.strictMode, clean);
  strictModeListeners.forEach((listener) => listener());
}

export function getNoteForSubject(subjectId: string): SubjectNote | null {
  return getAllNotesRecord()[subjectId] ?? null;
}

/** Build a backup snapshot without writing or changing any saved state. */
export function getLocalBackupDataSnapshot(): BackupData {
  const timer = getTimerSnapshot();
  return {
    subjects: getSubjectsSnapshot(),
    sessions: getSessionsSnapshot(),
    notes: getNotesSnapshot(),
    exam: getExamSnapshot(),
    selectedSubjectId: getSelectedSubjectSnapshot(),
    settings: {
      focusTone: getToneSnapshot(),
      soundSettings: getSoundSettingsSnapshot(),
      dailyGoalMinutes: getDailyGoalMinutesSnapshot(),
      keepScreenAwake: getWakeLockSettingSnapshot(),
      studyTheme: getStudyThemeSnapshot(),
      timerPresetId: timer.presetId,
      customDurations: timer.customDurations,
      selectedBadgeTitle: getBadgeTitleSnapshot(),
    },
  };
}

/** Replace only solo local data. Group/account state is deliberately untouched. */
export function replaceLocalBackupData(data: BackupData): void {
  if (!isBrowser()) return;
  const currentTimer = getTimerSnapshot();
  const timer = currentTimer.status === "idle"
    ? {
        ...currentTimer,
        presetId: data.settings.timerPresetId,
        customDurations: data.settings.customDurations,
      }
    : currentTimer;
  const settings = data.settings;
  const entries: [string, string | null][] = [
    [STORAGE_KEYS.subjects, JSON.stringify(data.subjects)],
    [STORAGE_KEYS.sessions, JSON.stringify(data.sessions)],
    [STORAGE_KEYS.notes, JSON.stringify(data.notes)],
    [STORAGE_KEYS.exam, data.exam === null ? null : JSON.stringify(data.exam)],
    [STORAGE_KEYS.selectedSubjectId, data.selectedSubjectId === null ? null : JSON.stringify(data.selectedSubjectId)],
    [STORAGE_KEYS.tone, JSON.stringify(settings.focusTone)],
    [STORAGE_KEYS.soundSettings, JSON.stringify(settings.soundSettings)],
    [STORAGE_KEYS.dailyGoalMinutes, JSON.stringify(settings.dailyGoalMinutes)],
    [STORAGE_KEYS.keepScreenAwake, JSON.stringify(settings.keepScreenAwake)],
    [STORAGE_KEYS.studyTheme, JSON.stringify(settings.studyTheme)],
    [STORAGE_KEYS.badgeTitle, settings.selectedBadgeTitle === null ? null : JSON.stringify(settings.selectedBadgeTitle)],
    [STORAGE_KEYS.timer, JSON.stringify(timer)],
    [STORAGE_KEYS.defaultSubjectCreated, JSON.stringify(true)],
  ];
  const previous = entries.map(([key]) => [key, window.localStorage.getItem(key)] as const);
  try {
    for (const [key, value] of entries) {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    }
  } catch (error) {
    for (const [key, value] of previous) {
      try {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
      } catch {
        // Best-effort rollback; the original write error is reported below.
      }
    }
    throw new Error(
      error instanceof Error && error.name === "QuotaExceededError"
        ? "There isn’t enough browser storage to restore this backup. No imported data was kept."
        : "The backup could not be saved in this browser. No imported data was kept.",
    );
  }

  subjectsCache = data.subjects;
  sessionsCache = data.sessions;
  notesCache = data.notes;
  examCache = data.exam;
  selectedSubjectCache = data.selectedSubjectId;
  toneCache = settings.focusTone;
  soundSettingsCache = settings.soundSettings;
  dailyGoalCache = settings.dailyGoalMinutes;
  wakeLockSettingCache = settings.keepScreenAwake;
  studyThemeCache = settings.studyTheme;
  badgeTitleCache = settings.selectedBadgeTitle;
  timerCache = timer;

  subjectsListeners.forEach((listener) => listener());
  sessionsListeners.forEach((listener) => listener());
  notesListeners.forEach((listener) => listener());
  examListeners.forEach((listener) => listener());
  selectedSubjectListeners.forEach((listener) => listener());
  toneListeners.forEach((listener) => listener());
  soundSettingsListeners.forEach((listener) => listener());
  dailyGoalListeners.forEach((listener) => listener());
  wakeLockSettingListeners.forEach((listener) => listener());
  studyThemeListeners.forEach((listener) => listener());
  badgeTitleListeners.forEach((listener) => listener());
  timerListeners.forEach((listener) => listener());
}

/**
 * Writes a note for one subject. Throws a StorageFullError if localStorage
 * is full so the UI can surface a human-readable message instead of silently
 * losing text.
 */
export function writeNoteContent(subjectId: string, content: string): void {
  if (!isBrowser()) return;
  const updatedAt = Date.now();
  const next: Record<string, SubjectNote> = {
    ...getAllNotesRecord(),
    [subjectId]: { subjectId, content, updatedAt },
  };
  try {
    window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(next));
    notesCache = next;
    notesListeners.forEach((listener) => listener());
  } catch (err: unknown) {
    // Rethrow a typed error so NotesEditor can display a warning.
    throw new StorageFullError(
      (err instanceof Error ? err.message : String(err)),
    );
  }
}

export class StorageFullError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageFullError";
  }
}

// PLANNER — versioned local persistence for the study planner.
function normalizePlannerDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function normalizePlannerWorkspace(raw: unknown): PlannerWorkspace | null {
  if (!isPlainObject(raw) || raw.version !== 1 || !Array.isArray(raw.exams)) return null;
  const exams = raw.exams.flatMap((value) => {
    if (!isPlainObject(value)) return [];
    const id = normalizeStoredId(value.id);
    const subjectId = normalizeStoredId(value.subjectId);
    if (!id || !subjectId || typeof value.name !== "string" || typeof value.syllabusText !== "string" || !normalizePlannerDate(value.date)) return [];
    const name = value.name.trim().slice(0, 120);
    if (!name || value.syllabusText.length > 8_000) return [];
    return [{ id, name, subjectId, date: value.date, syllabusText: value.syllabusText }];
  }).slice(0, 100);
  if (exams.length === 0) return null;

  const rawHours = isPlainObject(raw.availableHoursByWeekday) ? raw.availableHoursByWeekday : {};
  const availableHoursByWeekday: PlannerWorkspace["availableHoursByWeekday"] = {};
  for (let weekday = 0; weekday <= 6; weekday += 1) {
    const hours = rawHours[weekday];
    if (typeof hours === "number" && Number.isFinite(hours)) {
      availableHoursByWeekday[weekday as 0 | 1 | 2 | 3 | 4 | 5 | 6] = Math.min(24, Math.max(0, hours));
    }
  }

  const blockMinutes = typeof raw.blockMinutes === "number" && Number.isInteger(raw.blockMinutes)
    ? Math.min(180, Math.max(5, raw.blockMinutes))
    : 25;
  const weakSubjectIds = Array.isArray(raw.weakSubjectIds)
    ? [...new Set(raw.weakSubjectIds.filter((id): id is string => typeof id === "string" && id.length > 0 && id.length <= 128))].slice(0, 100)
    : [];

  const topicsByExam: Record<string, PlannerTopic[]> = {};
  if (isPlainObject(raw.topicsByExam)) {
    for (const [examId, rawTopics] of Object.entries(raw.topicsByExam)) {
      if (examId.length > 128 || !Array.isArray(rawTopics) || rawTopics.length > 40) continue;
      const topics = rawTopics.flatMap((topic): PlannerTopic[] => {
        if (!isPlainObject(topic) || typeof topic.name !== "string" || !topic.name.trim() || topic.name.length > 200 ||
            !Number.isInteger(topic.weight) || (topic.weight as number) < 1 || (topic.weight as number) > 5 ||
            !Number.isInteger(topic.estimatedBlocks) || (topic.estimatedBlocks as number) < 1 || (topic.estimatedBlocks as number) > 1_000) return [];
        return [{ name: topic.name.trim(), weight: topic.weight as number, estimatedBlocks: topic.estimatedBlocks as number }];
      });
      if (topics.length === rawTopics.length) topicsByExam[examId] = topics;
    }
  }

  // Plans are generated locally and revalidated on read to keep malformed saved data harmless.
  let plan: StudyPlan | null = null;
  if (isPlainObject(raw.plan) && isPlainObject(raw.plan.input) && Array.isArray(raw.plan.blocks) && Array.isArray(raw.plan.warnings)) {
    const input = raw.plan.input;
    const examsValid = Array.isArray(input.exams) && input.exams.length <= 100 && input.exams.every((exam) =>
      isPlainObject(exam) && typeof exam.id === "string" && exam.id.length <= 128 &&
      typeof exam.name === "string" && exam.name.length <= 120 &&
      typeof exam.subjectId === "string" && exam.subjectId.length <= 128 && normalizePlannerDate(exam.date),
    );
    const topicsValid = isPlainObject(input.topicsByExam) && Object.values(input.topicsByExam).every((topics) =>
      Array.isArray(topics) && topics.length <= 5_000 && topics.every((topic) =>
        isPlainObject(topic) && typeof topic.name === "string" && topic.name.length <= 200 &&
        Number.isInteger(topic.weight) && (topic.weight as number) >= 1 && (topic.weight as number) <= 5 &&
        Number.isInteger(topic.estimatedBlocks) && (topic.estimatedBlocks as number) >= 1 && (topic.estimatedBlocks as number) <= 1_000,
      ),
    );
    const planHoursValid = isPlainObject(input.availableHoursByWeekday) && Object.entries(input.availableHoursByWeekday).every(([day, value]) =>
      /^[0-6]$/.test(day) && typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 24,
    );
    const weakIdsValid = Array.isArray(input.weakSubjectIds) && input.weakSubjectIds.length <= 100 && input.weakSubjectIds.every((id) => typeof id === "string" && id.length <= 128);
    const planInputValid = examsValid && topicsValid && planHoursValid && weakIdsValid && normalizePlannerDate(input.startDate) &&
      (input.blockMinutes === undefined || (typeof input.blockMinutes === "number" && Number.isInteger(input.blockMinutes) && input.blockMinutes >= 5 && input.blockMinutes <= 180)) &&
      (input.bufferDaysBeforeExam === undefined || (typeof input.bufferDaysBeforeExam === "number" && Number.isInteger(input.bufferDaysBeforeExam) && input.bufferDaysBeforeExam >= 0 && input.bufferDaysBeforeExam <= 90));
    const blocks = raw.plan.blocks.flatMap((block): PlannerBlock[] => {
      if (!isPlainObject(block) || typeof block.id !== "string" || block.id.length > 512 || !normalizePlannerDate(block.date) ||
          typeof block.examId !== "string" || block.examId.length > 128 || typeof block.subjectId !== "string" || block.subjectId.length > 128 ||
          typeof block.topic !== "string" || block.topic.length > 200 || (block.kind !== "learn" && block.kind !== "revise") || typeof block.done !== "boolean") return [];
      const clean: PlannerBlock = { id: block.id, date: block.date, examId: block.examId, subjectId: block.subjectId, topic: block.topic, kind: block.kind, done: block.done };
      if (typeof block.completedBySessionId === "string" && block.completedBySessionId.length <= 128) clean.completedBySessionId = block.completedBySessionId;
      return [clean];
    });
    const warnings = raw.plan.warnings.flatMap((warning): PlannerWarning[] => {
      const reasons = ["invalid-input", "capacity", "no-study-days", "buffer-capacity"];
      if (!isPlainObject(warning) || typeof warning.examId !== "string" || warning.examId.length > 128 ||
          typeof warning.subjectId !== "string" || warning.subjectId.length > 128 || typeof warning.topic !== "string" || warning.topic.length > 200 ||
          (warning.kind !== "learn" && warning.kind !== "revise") || !Number.isInteger(warning.count) || (warning.count as number) < 1 ||
          typeof warning.message !== "string" || warning.message.length > 500 || !reasons.includes(String(warning.reason))) return [];
      return [{ examId: warning.examId, subjectId: warning.subjectId, topic: warning.topic, kind: warning.kind, count: warning.count as number, reason: warning.reason as PlannerWarning["reason"], message: warning.message }];
    });
    if (planInputValid && raw.plan.blocks.length <= 20_000 && blocks.length === raw.plan.blocks.length &&
        raw.plan.warnings.length <= 5_000 && warnings.length === raw.plan.warnings.length) {
      plan = { input: input as unknown as PlannerInput, blocks, warnings };
    }
  }

  return {
    version: 1,
    exams,
    availableHoursByWeekday,
    blockMinutes,
    weakSubjectIds,
    ...(Object.keys(topicsByExam).length > 0 ? { topicsByExam } : {}),
    plan,
  };
}

export function subscribePlanner(listener: Listener): () => void {
  ensureStorageListener();
  plannerListeners.add(listener);
  return () => plannerListeners.delete(listener);
}

export function getPlannerSnapshot(): PlannerWorkspace | null {
  if (plannerCache === undefined) {
    plannerCache = normalizePlannerWorkspace(readJson<unknown>(STORAGE_KEYS.planner));
  }
  return plannerCache;
}

export function getServerPlannerSnapshot(): PlannerWorkspace | null {
  return null;
}

export function savePlannerWorkspace(workspace: PlannerWorkspace): boolean {
  if (!isBrowser()) return false;
  const normalized = normalizePlannerWorkspace(workspace);
  // Never replace a useful saved plan with an accidentally empty draft.
  if (!normalized) return false;
  try {
    window.localStorage.setItem(STORAGE_KEYS.planner, JSON.stringify(normalized));
  } catch {
    return false;
  }
  plannerCache = normalized;
  plannerListeners.forEach((listener) => listener());
  return true;
}

/**
 * Erases all Focusroom data and Supabase auth storage on this device
 * (for shared computers) and resets all in-memory caches and subscribers.
 */
export function eraseAllLocalData(): void {
  if (isBrowser()) {
    try {
      for (const key of Object.values(STORAGE_KEYS)) {
        window.localStorage.removeItem(key);
      }
      const localKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (
          key &&
          (key.startsWith("focusroom:") ||
            key.startsWith("sb-") ||
            key.includes("supabase.auth"))
        ) {
          localKeys.push(key);
        }
      }
      for (const key of localKeys) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors.
    }

    try {
      if (typeof window.sessionStorage !== "undefined") {
        const sessionKeys: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i += 1) {
          const key = window.sessionStorage.key(i);
          if (
            key &&
            (key.startsWith("focusroom:") ||
              key.startsWith("sb-") ||
              key.includes("supabase.auth"))
          ) {
            sessionKeys.push(key);
          }
        }
        for (const key of sessionKeys) {
          window.sessionStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore sessionStorage access errors.
    }

    try {
      if (typeof document !== "undefined" && document.cookie) {
        for (const cookie of document.cookie.split(";")) {
          const name = cookie.split("=")[0]?.trim();
          if (name && (name.startsWith("sb-") || name.includes("supabase"))) {
            document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
          }
        }
      }
    } catch {
      // Ignore cookie access errors.
    }
  }

  timerCache = DEFAULT_TIMER_SNAPSHOT;
  examCache = null;
  subjectsCache = EMPTY_SUBJECTS;
  selectedSubjectCache = null;
  sessionsCache = EMPTY_SESSIONS;
  notesCache = EMPTY_NOTES;
  toneCache = DEFAULT_TONE;
  soundSettingsCache = DEFAULT_SOUND_SETTINGS;
  activeGroupCache = null;
  shareSubjectCache = false;
  joinedGroupSessionCache = null;
  mutedMembersCache = EMPTY_MUTED_MEMBERS;
  strictModeCache = DEFAULT_STRICT_MODE;
  dailyGoalCache = DEFAULT_DAILY_GOAL_MINUTES;
  wakeLockSettingCache = true;
  studyThemeCache = DEFAULT_STUDY_THEME;
  badgeTitleCache = null;
  plannerCache = null;
  musicCache = DEFAULT_MUSIC_SETTINGS;

  const allListenerSets = [
    timerListeners,
    examListeners,
    subjectsListeners,
    selectedSubjectListeners,
    sessionsListeners,
    notesListeners,
    toneListeners,
    soundSettingsListeners,
    activeGroupListeners,
    shareSubjectListeners,
    joinedGroupSessionListeners,
    mutedMembersListeners,
    strictModeListeners,
    dailyGoalListeners,
    wakeLockSettingListeners,
    studyThemeListeners,
    badgeTitleListeners,
    plannerListeners,
    musicListeners,
  ];
  for (const listeners of allListenerSets) {
    listeners.forEach((listener) => listener());
  }
}
