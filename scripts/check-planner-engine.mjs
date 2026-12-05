import assert from "node:assert/strict";
import { allocate, capacity, rebalance } from "../lib/planner/engine.ts";

const oneBlockHours = 25 / 60;
const dailyHours = (blocks) => Object.fromEntries(Array.from({ length: 7 }, (_, day) => [day, blocks * oneBlockHours]));
const topic = (name, weight = 3, estimatedBlocks = 1) => ({ name, weight, estimatedBlocks });

function input({ startDate, examDate, exams, topicsByExam, hours = 1, bufferDaysBeforeExam = 1 }) {
  const normalizedExams = exams ?? [{ id: "exam-1", name: "Biology", subjectId: "bio", date: examDate }];
  const normalizedTopics = topicsByExam ?? Object.fromEntries(normalizedExams.map((exam) => [exam.id, [topic("Cells")]]));
  return {
    exams: normalizedExams,
    topicsByExam: normalizedTopics,
    availableHoursByWeekday: dailyHours(hours),
    blockMinutes: 25,
    startDate,
    bufferDaysBeforeExam,
    weakSubjectIds: [],
  };
}

const noStudyWindow = allocate(input({ startDate: "2026-01-01", examDate: "2026-01-02" }));
assert.equal(noStudyWindow.blocks.filter((block) => block.kind === "learn").length, 0);
assert.ok(noStudyWindow.warnings.some((item) => item.reason === "no-study-days"));

const examToday = allocate(input({ startDate: "2026-01-02", examDate: "2026-01-02" }));
assert.equal(examToday.blocks.length, 0);
assert.ok(examToday.warnings.length > 0);

const pastExam = allocate(input({ startDate: "2026-01-03", examDate: "2026-01-02" }));
assert.equal(pastExam.blocks.length, 0);
assert.ok(pastExam.warnings.length > 0);

const zeroCapacity = allocate(input({ startDate: "2026-01-01", examDate: "2026-01-06", hours: 0 }));
assert.equal(zeroCapacity.blocks.length, 0);
assert.ok(zeroCapacity.warnings.some((item) => item.reason === "capacity"));
assert.equal(capacity("2026-02-30", dailyHours(1)), 0);
assert.equal(capacity("2026-01-01", dailyHours(1), 0), 0);

const sameDayExams = [
  { id: "exam-a", name: "Biology", subjectId: "bio", date: "2026-01-07" },
  { id: "exam-b", name: "History", subjectId: "history", date: "2026-01-07" },
];
const sharedCapacityPlan = allocate(input({
  startDate: "2026-01-01",
  exams: sameDayExams,
  topicsByExam: { "exam-a": [topic("Cells")], "exam-b": [topic("Empires")] },
  hours: 1,
}));
assert.ok(sharedCapacityPlan.blocks.some((block) => block.examId === "exam-a" && block.kind === "learn"));
assert.ok(sharedCapacityPlan.blocks.some((block) => block.examId === "exam-b" && block.kind === "learn"));
for (const date of new Set(sharedCapacityPlan.blocks.map((block) => block.date))) {
  assert.ok(sharedCapacityPlan.blocks.filter((block) => block.date === date).length <= capacity(date, sharedCapacityPlan.input.availableHoursByWeekday));
}

const constrainedExam = { id: "exam-tight", name: "Physics", subjectId: "physics", date: "2026-01-03" };
const constrained = allocate(input({
  startDate: "2026-01-01",
  exams: [constrainedExam],
  topicsByExam: { "exam-tight": [topic("Light", 1), topic("Motion", 3), topic("Forces", 5)] },
  hours: 1,
}));
const constrainedLearns = constrained.blocks.filter((block) => block.kind === "learn");
assert.equal(constrainedLearns.length, 1);
assert.equal(constrainedLearns[0].topic, "Forces");
assert.equal(constrained.warnings.filter((item) => item.kind === "learn").reduce((sum, item) => sum + item.count, 0), 2);

const normalExam = { id: "a-normal", name: "Biology", subjectId: "bio", date: "2026-01-03" };
const weakExam = { id: "z-weak", name: "Chemistry", subjectId: "chem", date: "2026-01-03" };
const weakPriority = allocate({
  ...input({
    startDate: "2026-01-01",
    exams: [normalExam, weakExam],
    topicsByExam: { "a-normal": [topic("Strong unit")], "z-weak": [topic("Weak unit")] },
    hours: 1,
  }),
  weakSubjectIds: ["chem"],
});
assert.equal(weakPriority.blocks.find((block) => block.kind === "learn")?.topic, "Weak unit");

const spacedInput = input({
  startDate: "2026-01-01",
  examDate: "2026-01-15",
  topicsByExam: { "exam-1": [topic("Cell respiration", 3, 1)] },
  hours: 1,
});
const spaced = allocate(spacedInput);
const learnDate = spaced.blocks.find((block) => block.kind === "learn")?.date;
assert.equal(learnDate, "2026-01-01");
for (const offset of [1, 3, 7]) {
  const expected = new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
  assert.ok(spaced.blocks.some((block) => block.kind === "revise" && block.date === expected));
}
assert.equal(JSON.stringify(spaced), JSON.stringify(allocate(spacedInput)), "allocation is deterministic");

const rebalanceInput = input({
  startDate: "2026-01-01",
  examDate: "2026-01-10",
  topicsByExam: { "exam-1": [topic("Atomic structure")] },
  hours: 1,
});
const original = allocate(rebalanceInput);
const missedLearn = original.blocks.find((block) => block.kind === "learn");
assert.ok(missedLearn);
const moved = rebalance(original, "2026-01-02", []);
assert.equal(moved.blocks.find((block) => block.id === missedLearn.id)?.date, "2026-01-03");
for (const date of new Set(moved.blocks.map((block) => block.date))) {
  assert.ok(moved.blocks.filter((block) => block.date === date).length <= capacity(date, moved.input.availableHoursByWeekday));
}

const completedMissed = rebalance(original, "2026-01-02", new Set([missedLearn.id]));
const completedBlock = completedMissed.blocks.find((block) => block.id === missedLearn.id);
assert.equal(completedBlock?.done, true);
assert.equal(completedBlock?.date, missedLearn.date);

console.log("Planner engine checks passed.");
