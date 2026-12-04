import assert from "node:assert/strict";
import { createBackup, mergeBackupData, parseBackupText } from "../lib/backup.ts";

const settings = {
  focusTone: "gentle",
  soundSettings: { muted: false, volume: 0.2 },
  dailyGoalMinutes: 90,
  keepScreenAwake: true,
  studyTheme: "night-sky",
  timerPresetId: "pomodoro",
  customDurations: { focusMinutes: 25, breakMinutes: 5 },
  selectedBadgeTitle: null,
};
const subject = { id: "math", name: "Math", color: "#34d399", createdAt: 1 };
const session = {
  id: "session-1", subjectId: "math", startedAt: 10, endedAt: 20,
  plannedMs: 10, actualFocusedMs: 8, completed: true,
};
const data = {
  subjects: [subject], sessions: [session], notes: {}, exam: null,
  selectedSubjectId: "math", settings,
};
const serialized = JSON.stringify(createBackup(data, "2026-01-01T00:00:00.000Z"));
const parsed = parseBackupText(serialized);
assert.equal(parsed.ok, true);
assert.equal(parseBackupText("{").ok, false);
assert.equal(parseBackupText(" ".repeat(10)).ok, false);
assert.match(parseBackupText(JSON.stringify(createBackup({
  ...data,
  notes: { math: { subjectId: "math", content: "<script>alert(1)</script>", updatedAt: 2 } },
}))).error, /invalid data/i);
assert.match(parseBackupText("x".repeat(5 * 1024 * 1024 + 1)).error, /5 MB/);

const local = {
  ...data,
  sessions: [{ ...session, id: "same", actualFocusedMs: 7 }],
  subjects: [{ ...subject, id: "same", name: "Local" }],
  notes: { math: { subjectId: "math", content: "Keep this note", updatedAt: 5 } },
  exam: { name: "Local exam", targetDate: "2026-06-01", targetTime: "09:00" },
  selectedSubjectId: "same",
};
const incoming = {
  ...data,
  sessions: [{ ...session, id: "same" }],
  subjects: [{ ...subject, id: "same", name: "Imported" }],
  notes: { math: { subjectId: "math", content: "", updatedAt: 6 } },
  exam: { name: "Imported exam", targetDate: "2026-06-02", targetTime: "09:00" },
};
const merged = mergeBackupData(local, incoming);
assert.equal(merged.subjects.length, 2);
assert.equal(merged.sessions.length, 2);
assert.equal(merged.notes.math.content, "Keep this note");
assert.equal(merged.exam.name, "Local exam");
assert.equal(merged.selectedSubjectId, "same");
console.log("Phase 3 backup checks passed.");
