import { createInitialTimerState } from "./timer";
import type {
  ExamGoal,
  FocusTone,
  JoinedGroupSession,
  PersistedTimerState,
  SoundSettings,
  StudySession,
  StudyThemeId,
  Subject,
  SubjectNote,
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
} as const;

const DEFAULT_TONE: FocusTone = "gentle";
const DEFAULT_SOUND_SETTINGS: SoundSettings = { muted: false, volume: 0.15 };
const DEFAULT_DAILY_GOAL_MINUTES = 120;
const DEFAULT_STUDY_THEME: StudyThemeId = "night-sky";
const DEFAULT_TIMER_SNAPSHOT: PersistedTimerState = createInitialTimerState();
const EMPTY_SUBJECTS: Subject[] = [];
const EMPTY_SESSIONS: StudySession[] = [];
const EMPTY_NOTES: Record<string, SubjectNote> = {};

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
const dailyGoalListeners = new Set<Listener>();
const wakeLockSettingListeners = new Set<Listener>();
const studyThemeListeners = new Set<Listener>();
const badgeTitleListeners = new Set<Listener>();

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
let dailyGoalCache: number | undefined;
let wakeLockSettingCache: boolean | undefined;
let studyThemeCache: StudyThemeId | undefined;
let badgeTitleCache: BadgeId | null | undefined;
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

function normalizeTimerState(
  raw: Partial<PersistedTimerState> | null,
): PersistedTimerState {
  if (!raw) return DEFAULT_TIMER_SNAPSHOT;
  // Backfill fields added in Part 2 so Part 1 localStorage entries stay compatible.
  return {
    ...DEFAULT_TIMER_SNAPSHOT,
    ...raw,
    sessionStartedAt: raw.sessionStartedAt ?? null,
    sessionPlannedMs: raw.sessionPlannedMs ?? null,
    accumulatedFocusMs: raw.accumulatedFocusMs ?? 0,
    activeSubjectId: raw.activeSubjectId ?? null,
    distractions: raw.distractions ?? 0,
    awayMs: raw.awayMs ?? 0,
    idleMs: raw.idleMs ?? 0,
    awayStartedAt: raw.awayStartedAt ?? null,
    lastActivityAt: raw.lastActivityAt ?? null,
    sessionIntention:
      typeof raw.sessionIntention === "string" ? raw.sessionIntention : undefined,
    readingMode: raw.readingMode === true,
  };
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
    examCache = readJson<ExamGoal>(STORAGE_KEYS.exam);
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
    const parsed = readJson<Subject[]>(STORAGE_KEYS.subjects);
    subjectsCache = Array.isArray(parsed) ? parsed : EMPTY_SUBJECTS;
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
    selectedSubjectCache = readJson<string>(STORAGE_KEYS.selectedSubjectId);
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
    const parsed = readJson<StudySession[]>(STORAGE_KEYS.sessions);
    sessionsCache = Array.isArray(parsed) ? parsed : EMPTY_SESSIONS;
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
    const parsed = readJson<Record<string, SubjectNote>>(STORAGE_KEYS.notes);
    notesCache =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : EMPTY_NOTES;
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
    activeGroupCache = readJson<string>(STORAGE_KEYS.activeGroupId);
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
    joinedGroupSessionCache = readJson<JoinedGroupSession>(
      STORAGE_KEYS.joinedGroupSession,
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
