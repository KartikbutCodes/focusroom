import type {
  PlannerBlock,
  PlannerExam,
  PlannerInput,
  PlannerTopic,
  PlannerWarning,
  StudyPlan,
} from "../types";

const DAY_MS = 24 * 60 * 60 * 1_000;
const REVISION_INTERVALS = [1, 3, 7] as const;
const DEFAULT_BLOCK_MINUTES = 25;
const DEFAULT_BUFFER_DAYS = 1;

interface LocalDateParts {
  year: number;
  month: number;
  day: number;
}

interface ExamWindow {
  exam: PlannerExam;
  examOrdinal: number;
  bufferStartOrdinal: number;
  studyOrdinals: number[];
  bufferOrdinals: number[];
}

interface WorkingCapacity {
  original: Map<number, number>;
  remaining: Map<number, number>;
  used: Map<number, number>;
}

function parseLocalDate(value: string): LocalDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
}

function ordinalFromParts(parts: LocalDateParts): number {
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / DAY_MS);
}

function ordinalFromDate(value: string): number | null {
  const parts = parseLocalDate(value);
  return parts ? ordinalFromParts(parts) : null;
}

function dateFromOrdinal(ordinal: number): string {
  const date = new Date(ordinal * DAY_MS);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function weekdayFromOrdinal(ordinal: number): number {
  return new Date(ordinal * DAY_MS).getUTCDay();
}

function addDays(date: string, days: number): string | null {
  const ordinal = ordinalFromDate(date);
  return ordinal === null ? null : dateFromOrdinal(ordinal + days);
}

/** Returns the number of focus blocks available on a local calendar date. */
export function capacity(
  date: string,
  availableHoursByWeekday: PlannerInput["availableHoursByWeekday"],
  blockMinutes = DEFAULT_BLOCK_MINUTES,
): number {
  const ordinal = ordinalFromDate(date);
  if (ordinal === null || !Number.isFinite(blockMinutes) || blockMinutes <= 0) return 0;
  const hours = availableHoursByWeekday[weekdayFromOrdinal(ordinal) as 0 | 1 | 2 | 3 | 4 | 5 | 6];
  if (!Number.isFinite(hours) || (hours ?? 0) <= 0) return 0;
  return Math.floor(((hours ?? 0) * 60) / blockMinutes);
}

function createCapacity(input: PlannerInput, lastOrdinal: number): WorkingCapacity {
  const startOrdinal = ordinalFromDate(input.startDate);
  const original = new Map<number, number>();
  const remaining = new Map<number, number>();
  const used = new Map<number, number>();
  if (startOrdinal === null) return { original, remaining, used };
  const endOrdinal = Math.min(lastOrdinal, startOrdinal + 3_660);
  for (let ordinal = startOrdinal; ordinal <= endOrdinal; ordinal += 1) {
    const available = capacity(dateFromOrdinal(ordinal), input.availableHoursByWeekday, input.blockMinutes);
    original.set(ordinal, available);
    remaining.set(ordinal, available);
    used.set(ordinal, 0);
  }
  return { original, remaining, used };
}

function validExam(exam: PlannerExam): boolean {
  return Boolean(
    exam && typeof exam.id === "string" && exam.id.trim() && exam.id.length <= 128 &&
    typeof exam.subjectId === "string" && exam.subjectId.trim() && exam.subjectId.length <= 128 &&
    typeof exam.name === "string" && exam.name.trim() && exam.name.length <= 120 &&
    ordinalFromDate(exam.date) !== null,
  );
}

function validTopic(topic: PlannerTopic): boolean {
  return Boolean(
    topic && typeof topic.name === "string" && topic.name.trim() && topic.name.length <= 200 &&
    Number.isInteger(topic.weight) && topic.weight >= 1 && topic.weight <= 5 &&
    Number.isInteger(topic.estimatedBlocks) && topic.estimatedBlocks >= 1 && topic.estimatedBlocks <= 1_000,
  );
}

function warning(
  examId: string,
  subjectId: string,
  topic: string,
  kind: PlannerWarning["kind"],
  count: number,
  reason: PlannerWarning["reason"],
): PlannerWarning {
  const message = reason === "invalid-input"
    ? `“${topic}” has invalid planner data and was skipped.`
    : reason === "no-study-days"
      ? `${count} ${kind} block${count === 1 ? "" : "s"} for “${topic}” could not fit before the exam; there are no eligible study days.`
      : reason === "buffer-capacity"
        ? `${count} light review block${count === 1 ? "" : "s"} for “${topic}” could not fit in the exam buffer day.`
        : `${count} ${kind} block${count === 1 ? "" : "s"} for “${topic}” could not fit because daily capacity is full.`;
  return { examId, subjectId, topic, kind, count, reason, message };
}

function normalizedInput(input: PlannerInput): { input: PlannerInput; warnings: PlannerWarning[] } {
  const warnings: PlannerWarning[] = [];
  const blockMinutes = Number.isInteger(input.blockMinutes) && (input.blockMinutes ?? 0) > 0
    ? input.blockMinutes
    : DEFAULT_BLOCK_MINUTES;
  const bufferDaysBeforeExam = Number.isInteger(input.bufferDaysBeforeExam) && (input.bufferDaysBeforeExam ?? -1) >= 0
    ? input.bufferDaysBeforeExam
    : DEFAULT_BUFFER_DAYS;
  if (blockMinutes !== input.blockMinutes && input.blockMinutes !== undefined) {
    warnings.push(warning("", "", "Block length", "learn", 1, "invalid-input"));
  }
  if (bufferDaysBeforeExam !== input.bufferDaysBeforeExam && input.bufferDaysBeforeExam !== undefined) {
    warnings.push(warning("", "", "Exam buffer", "revise", 1, "invalid-input"));
  }
  return {
    input: { ...input, blockMinutes, bufferDaysBeforeExam },
    warnings,
  };
}

function buildWindows(input: PlannerInput, warnings: PlannerWarning[]): ExamWindow[] {
  const startOrdinal = ordinalFromDate(input.startDate);
  if (startOrdinal === null) {
    warnings.push(warning("", "", "Plan start date", "learn", 1, "invalid-input"));
    return [];
  }
  const exams = input.exams.filter((exam) => {
    if (validExam(exam)) return true;
    warnings.push(warning(exam?.id ?? "", exam?.subjectId ?? "", exam?.name ?? "Exam", "learn", 1, "invalid-input"));
    return false;
  });
  return exams
    .map((exam) => {
      const examOrdinal = ordinalFromDate(exam.date) as number;
      const bufferStartOrdinal = examOrdinal - (input.bufferDaysBeforeExam ?? DEFAULT_BUFFER_DAYS);
      const studyOrdinals: number[] = [];
      const bufferOrdinals: number[] = [];
      const first = Math.max(startOrdinal, startOrdinal < examOrdinal ? startOrdinal : examOrdinal);
      const limit = Math.min(examOrdinal - 1, startOrdinal + 3_660);
      for (let ordinal = first; ordinal <= limit; ordinal += 1) {
        if (ordinal >= bufferStartOrdinal) bufferOrdinals.push(ordinal);
        else studyOrdinals.push(ordinal);
      }
      return { exam, examOrdinal, bufferStartOrdinal, studyOrdinals, bufferOrdinals };
    })
    .sort((left, right) => {
      const dueDateOrder = left.examOrdinal - right.examOrdinal;
      if (dueDateOrder !== 0) return dueDateOrder;
      const leftWeak = input.weakSubjectIds.includes(left.exam.subjectId);
      const rightWeak = input.weakSubjectIds.includes(right.exam.subjectId);
      return Number(rightWeak) - Number(leftWeak) || left.exam.id.localeCompare(right.exam.id);
    });
}

function getValidTopics(exam: PlannerExam, input: PlannerInput, warnings: PlannerWarning[]) {
  return (input.topicsByExam[exam.id] ?? []).flatMap((topic, index) => {
    if (!validTopic(topic)) {
      warnings.push(warning(exam.id, exam.subjectId, topic?.name ?? `Topic ${index + 1}`, "learn", 1, "invalid-input"));
      return [];
    }
    return [{ topic, index, target: topic.estimatedBlocks }];
  });
}

function chooseWeightedTopic(
  topics: ReturnType<typeof getValidTopics>,
  assigned: Map<number, number>,
) {
  return topics
    .filter((entry) => (assigned.get(entry.index) ?? 0) < entry.target)
    .slice()
    .sort((left, right) => {
      const leftScore = left.topic.weight / ((assigned.get(left.index) ?? 0) + 1);
      const rightScore = right.topic.weight / ((assigned.get(right.index) ?? 0) + 1);
      return rightScore - leftScore || right.topic.weight - left.topic.weight || left.index - right.index;
    })[0];
}

function chooseLeastUsedDay(ordinals: number[], working: WorkingCapacity): number | null {
  const available = ordinals.filter((ordinal) => (working.remaining.get(ordinal) ?? 0) > 0);
  available.sort((left, right) => {
    const leftCapacity = working.original.get(left) ?? 0;
    const rightCapacity = working.original.get(right) ?? 0;
    const leftUse = (working.used.get(left) ?? 0) / Math.max(1, leftCapacity);
    const rightUse = (working.used.get(right) ?? 0) / Math.max(1, rightCapacity);
    return leftUse - rightUse || left - right;
  });
  return available[0] ?? null;
}

function addBlock(
  working: WorkingCapacity,
  blocks: PlannerBlock[],
  block: PlannerBlock,
  ordinal: number,
) {
  const remaining = working.remaining.get(ordinal) ?? 0;
  if (remaining <= 0) return false;
  working.remaining.set(ordinal, remaining - 1);
  working.used.set(ordinal, (working.used.get(ordinal) ?? 0) + 1);
  blocks.push(block);
  return true;
}

function bufferLimit(working: WorkingCapacity, ordinal: number): number {
  const dayCapacity = working.original.get(ordinal) ?? 0;
  if (dayCapacity <= 0) return 0;
  return Math.max(1, Math.floor(dayCapacity * 0.25));
}

function makeBlockId(...parts: (string | number)[]): string {
  return parts.map((part) => encodeURIComponent(String(part))).join(":");
}

/** Builds a deterministic learning and spaced-revision schedule. */
export function allocate(input: PlannerInput): StudyPlan {
  const normalized = normalizedInput(input);
  const effectiveInput = normalized.input;
  const warnings = normalized.warnings;
  const windows = buildWindows(effectiveInput, warnings);
  const latestExam = windows.reduce((latest, window) => Math.max(latest, window.examOrdinal), ordinalFromDate(effectiveInput.startDate) ?? 0);
  const working = createCapacity(effectiveInput, latestExam - 1);
  const blocks: PlannerBlock[] = [];
  const learnedByExam = new Map<string, { block: PlannerBlock; topicIndex: number; weight: number }[]>();
  const validTopicsByExam = new Map<string, ReturnType<typeof getValidTopics>>();

  for (const window of windows) {
    const { exam, studyOrdinals } = window;
    const topics = getValidTopics(exam, effectiveInput, warnings);
    validTopicsByExam.set(exam.id, topics);
    const totalRequested = topics.reduce((total, entry) => total + entry.target, 0);
    const availableSlots = studyOrdinals.reduce((total, ordinal) => total + (working.remaining.get(ordinal) ?? 0), 0);
    const assigned = new Map<number, number>();
    const learnBlocks: { block: PlannerBlock; topicIndex: number; weight: number }[] = [];
    const countToSchedule = Math.min(totalRequested, availableSlots);

    for (let slot = 0; slot < countToSchedule; slot += 1) {
      const selected = chooseWeightedTopic(topics, assigned);
      const day = chooseLeastUsedDay(studyOrdinals, working);
      if (!selected || day === null) break;
      const topicCount = (assigned.get(selected.index) ?? 0) + 1;
      const block: PlannerBlock = {
        id: makeBlockId(exam.id, selected.index, "learn", topicCount),
        date: dateFromOrdinal(day),
        examId: exam.id,
        subjectId: exam.subjectId,
        topic: selected.topic.name.trim(),
        kind: "learn",
        done: false,
      };
      if (!addBlock(working, blocks, block, day)) break;
      assigned.set(selected.index, topicCount);
      learnBlocks.push({ block, topicIndex: selected.index, weight: selected.topic.weight });
    }

    for (const entry of topics) {
      const missing = entry.target - (assigned.get(entry.index) ?? 0);
      if (missing > 0) {
        warnings.push(warning(
          exam.id,
          exam.subjectId,
          entry.topic.name,
          "learn",
          missing,
          studyOrdinals.length === 0 ? "no-study-days" : "capacity",
        ));
      }
    }
    if (totalRequested === 0 && (effectiveInput.topicsByExam[exam.id]?.length ?? 0) === 0) {
      warnings.push(warning(exam.id, exam.subjectId, exam.name, "learn", 1, "invalid-input"));
    }
    learnedByExam.set(exam.id, learnBlocks);
  }

  const bufferUse = new Map<string, number>();
  const revisionCounts = new Map<string, number>();
  const revisionSort = [...learnedByExam.entries()].flatMap(([examId, learnBlocks]) => {
    const window = windows.find((entry) => entry.exam.id === examId);
    return learnBlocks.map((learned) => ({ ...learned, window }));
  }).sort((left, right) => {
    const leftDay = ordinalFromDate(left.block.date) ?? 0;
    const rightDay = ordinalFromDate(right.block.date) ?? 0;
    return leftDay - rightDay || (left.window?.examOrdinal ?? 0) - (right.window?.examOrdinal ?? 0) || left.topicIndex - right.topicIndex;
  });

  function addRevision(
    window: ExamWindow,
    topicName: string,
    topicIndex: number,
    id: string,
    day: number,
    isBufferReview: boolean,
  ) {
    const date = dateFromOrdinal(day);
    const buffer = day >= window.bufferStartOrdinal;
    const key = `${window.exam.id}:${date}`;
    if (buffer && (bufferUse.get(key) ?? 0) >= bufferLimit(working, day)) return false;
    const block: PlannerBlock = {
      id,
      date,
      examId: window.exam.id,
      subjectId: window.exam.subjectId,
      topic: topicName,
      kind: "revise",
      done: false,
    };
    if (!addBlock(working, blocks, block, day)) return false;
    if (buffer || isBufferReview) bufferUse.set(key, (bufferUse.get(key) ?? 0) + 1);
    const topicKey = `${window.exam.id}:${topicIndex}`;
    revisionCounts.set(topicKey, (revisionCounts.get(topicKey) ?? 0) + 1);
    return true;
  }

  for (const learned of revisionSort) {
    const window = learned.window;
    if (!window) continue;
    const learnOrdinal = ordinalFromDate(learned.block.date);
    if (learnOrdinal === null) continue;
    for (const interval of REVISION_INTERVALS) {
      const targetDay = learnOrdinal + interval;
      if (targetDay >= window.examOrdinal || targetDay < (ordinalFromDate(effectiveInput.startDate) ?? 0)) continue;
      if (!addRevision(
        window,
        learned.block.topic,
        learned.topicIndex,
        makeBlockId(learned.block.id, "revise", interval),
        targetDay,
        false,
      )) {
        warnings.push(warning(window.exam.id, window.exam.subjectId, learned.block.topic, "revise", 1, "capacity"));
      }
    }
  }

  // Keep the exam buffer light: add no more than one short review per buffer day and exam.
  for (const window of windows) {
    const learned = learnedByExam.get(window.exam.id) ?? [];
    if (learned.length === 0) continue;
    const topics = validTopicsByExam.get(window.exam.id) ?? [];
    for (const day of window.bufferOrdinals) {
      const alreadyReviewed = blocks.some((block) => block.examId === window.exam.id && block.kind === "revise" && block.date === dateFromOrdinal(day));
      if (alreadyReviewed) continue;
      const selected = topics.slice().sort((left, right) => {
        const leftCount = revisionCounts.get(`${window.exam.id}:${left.index}`) ?? 0;
        const rightCount = revisionCounts.get(`${window.exam.id}:${right.index}`) ?? 0;
        return leftCount - rightCount || right.topic.weight - left.topic.weight || left.index - right.index;
      })[0];
      if (!selected) continue;
      if (!addRevision(
        window,
        selected.topic.name.trim(),
        selected.index,
        makeBlockId(window.exam.id, selected.index, "buffer-review", dateFromOrdinal(day)),
        day,
        true,
      )) {
        warnings.push(warning(window.exam.id, window.exam.subjectId, selected.topic.name, "revise", 1, "buffer-capacity"));
      }
    }
  }

  blocks.sort((left, right) => left.date.localeCompare(right.date) || left.examId.localeCompare(right.examId) || left.kind.localeCompare(right.kind) || left.id.localeCompare(right.id));
  return { input: effectiveInput, blocks, warnings };
}

function normalizeCompleted(completedBlocks: ReadonlySet<string> | readonly string[]): Set<string> {
  return completedBlocks instanceof Set ? new Set(completedBlocks) : new Set(completedBlocks);
}

/** Moves missed blocks forward without exceeding daily capacity or the exam buffer rules. */
export function rebalance(
  plan: StudyPlan,
  today: string,
  completedBlocks: ReadonlySet<string> | readonly string[],
): StudyPlan {
  const todayOrdinal = ordinalFromDate(today);
  if (todayOrdinal === null) {
    return {
      ...plan,
      warnings: [...plan.warnings, warning("", "", "Today’s date", "learn", 1, "invalid-input")],
    };
  }

  const completed = normalizeCompleted(completedBlocks);
  const windows = buildWindows(plan.input, []);
  const latestExam = windows.reduce((latest, window) => Math.max(latest, window.examOrdinal), todayOrdinal);
  const working = createCapacity(plan.input, latestExam - 1);
  const blocks = plan.blocks.map((block) => ({
    ...block,
    done: block.done || completed.has(block.id),
  }));
  const examById = new Map(windows.map((window) => [window.exam.id, window]));
  const movable = blocks
    .filter((block) => !block.done && (ordinalFromDate(block.date) ?? todayOrdinal) < todayOrdinal)
    .sort((left, right) => {
      const leftExam = examById.get(left.examId)?.examOrdinal ?? Number.MAX_SAFE_INTEGER;
      const rightExam = examById.get(right.examId)?.examOrdinal ?? Number.MAX_SAFE_INTEGER;
      return leftExam - rightExam || left.date.localeCompare(right.date) || left.id.localeCompare(right.id);
    });
  const movableIds = new Set(movable.map((block) => block.id));

  for (const block of blocks) {
    if (movableIds.has(block.id)) continue;
    const ordinal = ordinalFromDate(block.date);
    if (ordinal === null || ordinal < todayOrdinal) continue;
    const remaining = working.remaining.get(ordinal);
    if (remaining !== undefined) {
      working.remaining.set(ordinal, Math.max(0, remaining - 1));
      working.used.set(ordinal, (working.used.get(ordinal) ?? 0) + 1);
    }
  }

  const warnings = plan.warnings.slice();
  const bufferUse = new Map<string, number>();
  for (const block of blocks) {
    const window = examById.get(block.examId);
    const ordinal = ordinalFromDate(block.date);
    if (!window || ordinal === null || block.kind !== "revise" || ordinal < window.bufferStartOrdinal) continue;
    const key = `${block.examId}:${block.date}`;
    bufferUse.set(key, (bufferUse.get(key) ?? 0) + 1);
  }

  for (const block of movable) {
    const window = examById.get(block.examId);
    if (!window) {
      warnings.push(warning(block.examId, block.subjectId, block.topic, block.kind, 1, "no-study-days"));
      continue;
    }
    const candidates: number[] = [];
    const endOrdinal = Math.min(window.examOrdinal - 1, todayOrdinal + 3_660);
    const firstOrdinal = Math.max(todayOrdinal, ordinalFromDate(plan.input.startDate) ?? todayOrdinal);
    for (let ordinal = firstOrdinal; ordinal <= endOrdinal; ordinal += 1) {
      if (block.kind === "learn" && ordinal >= window.bufferStartOrdinal) continue;
      if ((working.remaining.get(ordinal) ?? 0) <= 0) continue;
      if (ordinal >= window.bufferStartOrdinal && block.kind === "revise") {
        const key = `${block.examId}:${dateFromOrdinal(ordinal)}`;
        if ((bufferUse.get(key) ?? 0) >= bufferLimit(working, ordinal)) continue;
      }
      candidates.push(ordinal);
    }
    const destination = candidates[0];
    if (destination === undefined) {
      warnings.push(warning(
        block.examId,
        block.subjectId,
        block.topic,
        block.kind,
        1,
        block.kind === "revise" && window.bufferOrdinals.some((day) => day >= todayOrdinal)
          ? "buffer-capacity"
          : "no-study-days",
      ));
      continue;
    }
    working.remaining.set(destination, (working.remaining.get(destination) ?? 0) - 1);
    working.used.set(destination, (working.used.get(destination) ?? 0) + 1);
    const destinationDate = dateFromOrdinal(destination);
    if (block.kind === "revise" && destination >= window.bufferStartOrdinal) {
      const key = `${block.examId}:${destinationDate}`;
      bufferUse.set(key, (bufferUse.get(key) ?? 0) + 1);
    }
    const blockIndex = blocks.findIndex((candidate) => candidate.id === block.id);
    if (blockIndex >= 0) blocks[blockIndex] = { ...blocks[blockIndex], date: destinationDate };
  }

  blocks.sort((left, right) => left.date.localeCompare(right.date) || left.examId.localeCompare(right.examId) || left.kind.localeCompare(right.kind) || left.id.localeCompare(right.id));
  return { ...plan, blocks, warnings };
}

/** Exposed for UI date labels and pure calendar calculations. */
export function addPlannerDays(date: string, days: number): string | null {
  return addDays(date, days);
}
