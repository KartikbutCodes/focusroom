import type {
  CustomDurations,
  ExamGoal,
  FocusTone,
  SoundSettings,
  StudySession,
  StudyThemeId,
  Subject,
  SubjectNote,
  TimerPresetId,
} from "./types";
import type { BadgeId } from "./progress";

export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export interface BackupSettings {
  focusTone: FocusTone;
  soundSettings: SoundSettings;
  dailyGoalMinutes: number;
  keepScreenAwake: boolean;
  studyTheme: StudyThemeId;
  timerPresetId: TimerPresetId;
  customDurations: CustomDurations;
  selectedBadgeTitle: BadgeId | null;
}

export interface BackupData {
  subjects: Subject[];
  sessions: StudySession[];
  notes: Record<string, SubjectNote>;
  exam: ExamGoal | null;
  selectedSubjectId: string | null;
  settings: BackupSettings;
}

export interface FocusroomBackup {
  format: "focusroom-backup";
  version: typeof BACKUP_VERSION;
  createdAt: string;
  data: BackupData;
}

export type BackupParseResult =
  | { ok: true; backup: FocusroomBackup }
  | { ok: false; error: string };

const SUBJECT_KEYS = ["id", "name", "color", "createdAt"];
const SESSION_KEYS = [
  "id", "subjectId", "startedAt", "endedAt", "plannedMs", "actualFocusedMs",
  "completed", "distractions", "awayMs", "idleMs", "focusScore", "strictMode",
  "intention", "intentionResult", "mode",
];
const NOTE_KEYS = ["subjectId", "content", "updatedAt"];
const SETTINGS_KEYS = [
  "focusTone", "soundSettings", "dailyGoalMinutes",
  "keepScreenAwake", "studyTheme", "timerPresetId", "customDurations",
  "selectedBadgeTitle",
];
const BADGE_IDS: BadgeId[] = [
  "first-session", "streak-3", "streak-7", "streak-30", "hours-10",
  "hours-50", "night-owl", "early-bird", "steady-focus",
];

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function hasKeys(value: Record<string, unknown>, required: string[]): boolean {
  return required.every((key) => Object.hasOwn(value, key));
}

function isSafeText(value: unknown, maxLength: number, allowNewlines = false): value is string {
  if (typeof value !== "string" || value.length > maxLength) return false;
  if (allowNewlines ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) : /[\r\n\u0000-\u001f\u007f]/.test(value)) return false;
  return !/<\/?[a-z][^>]*>/i.test(value);
}

function isId(value: unknown, maxLength = 128): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength && !/[\u0000-\u001f<>]/.test(value);
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function isValidDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateSubject(value: unknown): value is Subject {
  if (!isObject(value) || !hasOnlyKeys(value, SUBJECT_KEYS) || !hasKeys(value, SUBJECT_KEYS)) return false;
  return isId(value.id) && isSafeText(value.name, 80) && value.name.trim().length > 0 &&
    typeof value.color === "string" && /^#[\da-f]{6}$/i.test(value.color) &&
    isFiniteInRange(value.createdAt, 0, Number.MAX_SAFE_INTEGER);
}

function validateSession(value: unknown): value is StudySession {
  if (!isObject(value) || !hasOnlyKeys(value, SESSION_KEYS) || !hasKeys(value, [
    "id", "subjectId", "startedAt", "endedAt", "plannedMs", "actualFocusedMs", "completed",
  ])) return false;
  if (
    !isId(value.id) || !isId(value.subjectId) ||
    !isFiniteInRange(value.startedAt, 0, Number.MAX_SAFE_INTEGER) ||
    !isFiniteInRange(value.endedAt, value.startedAt, Number.MAX_SAFE_INTEGER) ||
    !isFiniteInRange(value.plannedMs, 0, 7 * 24 * 60 * 60 * 1_000) ||
    !isFiniteInRange(value.actualFocusedMs, 0, 7 * 24 * 60 * 60 * 1_000) ||
    typeof value.completed !== "boolean"
  ) return false;
  for (const key of ["distractions", "awayMs", "idleMs"] as const) {
    if (Object.hasOwn(value, key) && !isFiniteInRange(value[key], 0, 7 * 24 * 60 * 60 * 1_000)) return false;
  }
  if (Object.hasOwn(value, "focusScore") && !isFiniteInRange(value.focusScore, 0, 100)) return false;
  if (Object.hasOwn(value, "strictMode") && typeof value.strictMode !== "boolean") return false;
  if (Object.hasOwn(value, "intention") && !isSafeText(value.intention, 2_000)) return false;
  if (Object.hasOwn(value, "intentionResult") && !["yes", "partly", "no"].includes(String(value.intentionResult))) return false;
  if (Object.hasOwn(value, "mode") && value.mode !== "reading") return false;
  return true;
}

function validateNotes(value: unknown): value is Record<string, SubjectNote> {
  if (!isObject(value) || Object.keys(value).length > 1_000) return false;
  return Object.entries(value).every(([key, note]) =>
    isId(key) && isObject(note) && hasOnlyKeys(note, NOTE_KEYS) && hasKeys(note, NOTE_KEYS) &&
    note.subjectId === key && isSafeText(note.content, 500_000, true) &&
    isFiniteInRange(note.updatedAt, 0, Number.MAX_SAFE_INTEGER),
  );
}

function validateExam(value: unknown): value is ExamGoal | null {
  if (value === null) return true;
  return isObject(value) && hasOnlyKeys(value, ["name", "targetDate", "targetTime"]) &&
    hasKeys(value, ["name", "targetDate", "targetTime"]) &&
    isSafeText(value.name, 60) && value.name.trim().length > 0 &&
    typeof value.targetDate === "string" && isValidDate(value.targetDate) &&
    typeof value.targetTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.targetTime);
}

function validateSettings(value: unknown): value is BackupSettings {
  if (!isObject(value) || !hasOnlyKeys(value, SETTINGS_KEYS) || !hasKeys(value, SETTINGS_KEYS)) return false;
  if (!isObject(value.soundSettings) || !hasOnlyKeys(value.soundSettings, ["muted", "volume"]) ||
      !hasKeys(value.soundSettings, ["muted", "volume"]) || typeof value.soundSettings.muted !== "boolean" ||
      !isFiniteInRange(value.soundSettings.volume, 0, 1)) return false;
  const durations = value.customDurations;
  if (!isObject(durations) || !hasOnlyKeys(durations, ["focusMinutes", "breakMinutes"]) ||
      !hasKeys(durations, ["focusMinutes", "breakMinutes"]) ||
      !Number.isInteger(durations.focusMinutes) || !isFiniteInRange(durations.focusMinutes, 1, 180) ||
      !Number.isInteger(durations.breakMinutes) || !isFiniteInRange(durations.breakMinutes, 1, 60)) return false;
  return (value.focusTone === "gentle" || value.focusTone === "strict" || value.focusTone === "savage") &&
    Number.isInteger(value.dailyGoalMinutes) && isFiniteInRange(value.dailyGoalMinutes, 1, 1440) &&
    typeof value.keepScreenAwake === "boolean" &&
    (value.studyTheme === "night-sky" || value.studyTheme === "rainy-window" || value.studyTheme === "pixel-room") &&
    (value.timerPresetId === "pomodoro" || value.timerPresetId === "deep-work" || value.timerPresetId === "custom") &&
    (value.selectedBadgeTitle === null || BADGE_IDS.includes(value.selectedBadgeTitle as BadgeId));
}

function validateBackup(value: unknown): value is FocusroomBackup {
  if (!isObject(value) || !hasOnlyKeys(value, ["format", "version", "createdAt", "data"]) ||
      !hasKeys(value, ["format", "version", "createdAt", "data"]) ||
      value.format !== "focusroom-backup" || value.version !== BACKUP_VERSION ||
      typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt)) ||
      !isObject(value.data) || !hasOnlyKeys(value.data, ["subjects", "sessions", "notes", "exam", "selectedSubjectId", "settings"]) ||
      !hasKeys(value.data, ["subjects", "sessions", "notes", "exam", "selectedSubjectId", "settings"])) return false;
  const data = value.data;
  return Array.isArray(data.subjects) && data.subjects.length <= 1_000 && data.subjects.every(validateSubject) &&
    Array.isArray(data.sessions) && data.sessions.length <= 100_000 && data.sessions.every(validateSession) &&
    validateNotes(data.notes) && validateExam(data.exam) &&
    (data.selectedSubjectId === null || isId(data.selectedSubjectId)) && validateSettings(data.settings);
}

export function createBackup(data: BackupData, createdAt = new Date().toISOString()): FocusroomBackup {
  return { format: "focusroom-backup", version: BACKUP_VERSION, createdAt, data };
}

export function parseBackupText(text: string): BackupParseResult {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    return { ok: false, error: "This backup is larger than 5 MB." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (!validateBackup(parsed)) {
    return { ok: false, error: "This backup has an unsupported version or invalid data. Your saved data was not changed." };
  }
  return { ok: true, backup: parsed };
}

function sameData(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function uniqueImportedId(id: string, used: Set<string>, suffix: string): string {
  let next = `${id}-import-${suffix}`;
  let attempt = 2;
  while (used.has(next)) {
    next = `${id}-import-${suffix}-${attempt}`;
    attempt += 1;
  }
  return next;
}

export function mergeBackupData(local: BackupData, incoming: BackupData): BackupData {
  const subjects = local.subjects.slice();
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const usedSubjectIds = new Set(subjectById.keys());
  const subjectIdMap = new Map<string, string>();

  incoming.subjects.forEach((subject, index) => {
    const existing = subjectById.get(subject.id);
    if (!existing) {
      subjects.push(subject);
      subjectById.set(subject.id, subject);
      usedSubjectIds.add(subject.id);
      subjectIdMap.set(subject.id, subject.id);
    } else if (sameData(existing, subject)) {
      subjectIdMap.set(subject.id, subject.id);
    } else {
      const newId = uniqueImportedId(subject.id, usedSubjectIds, String(index + 1));
      const remapped = { ...subject, id: newId };
      subjects.push(remapped);
      subjectById.set(newId, remapped);
      usedSubjectIds.add(newId);
      subjectIdMap.set(subject.id, newId);
    }
  });

  const sessions = local.sessions.slice();
  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const usedSessionIds = new Set(sessionById.keys());
  incoming.sessions.forEach((session, index) => {
    const imported = {
      ...session,
      subjectId: subjectIdMap.get(session.subjectId) ?? session.subjectId,
    };
    const existing = sessionById.get(session.id);
    if (!existing) {
      sessions.push(imported);
      sessionById.set(imported.id, imported);
      usedSessionIds.add(imported.id);
    } else if (!sameData(existing, imported)) {
      const newId = uniqueImportedId(session.id, usedSessionIds, String(index + 1));
      const remapped = { ...imported, id: newId };
      sessions.push(remapped);
      sessionById.set(newId, remapped);
      usedSessionIds.add(newId);
    }
  });

  const notes = { ...local.notes };
  for (const [oldId, note] of Object.entries(incoming.notes)) {
    const subjectId = subjectIdMap.get(oldId) ?? oldId;
    const existing = notes[subjectId];
    if (existing?.content.trim()) continue;
    notes[subjectId] = { ...note, subjectId };
  }

  return {
    subjects,
    sessions,
    notes,
    exam: local.exam ?? incoming.exam,
    selectedSubjectId: local.selectedSubjectId ??
      (incoming.selectedSubjectId ? subjectIdMap.get(incoming.selectedSubjectId) ?? incoming.selectedSubjectId : null),
    settings: local.settings,
  };
}
