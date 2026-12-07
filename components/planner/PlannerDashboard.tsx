"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { allocate } from "@/lib/planner/engine";
import { syllabusLineTopics } from "@/lib/planner/topics";
import type { PlannerExamDraft, PlannerTopic, PlannerWeekday, PlannerWorkspace, Subject } from "@/lib/types";
import {
  createSubject,
  getPlannerSnapshot,
  getServerPlannerSnapshot,
  getServerSubjectsSnapshot,
  getSubjectsSnapshot,
  savePlannerWorkspace,
  subscribePlanner,
  subscribeSubjects,
} from "@/lib/storage";
import { PlannerPlanView } from "./PlannerPlanView";
import { PlannerTopicEditor } from "./PlannerTopicEditor";
import { SkyBackground } from "@/components/SkyBackground";
import { computeSkyPalette } from "@/lib/sky";
import { useStudyTheme } from "@/hooks/useStudyTheme";

const WEEKDAYS: { index: PlannerWeekday; label: string }[] = [
  { index: 1, label: "Monday" }, { index: 2, label: "Tuesday" },
  { index: 3, label: "Wednesday" }, { index: 4, label: "Thursday" },
  { index: 5, label: "Friday" }, { index: 6, label: "Saturday" },
  { index: 0, label: "Sunday" },
];

const INITIAL_HOURS: PlannerWorkspace["availableHoursByWeekday"] = {
  0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2,
};

type PlannerConfig = Pick<PlannerWorkspace, "exams" | "availableHoursByWeekday" | "blockMinutes" | "weakSubjectIds">;

function localDateString(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function createDraft(): PlannerExamDraft {
  return { id: crypto.randomUUID(), name: "", subjectId: "", date: "", syllabusText: "" };
}

function fieldClass() {
  return "mt-1.5 w-full rounded-xl border border-white/10 bg-slate-950/65 px-3.5 py-2.5 text-sm text-slate-100 outline-none transition focus-visible:border-emerald-300/60 focus-visible:ring-2 focus-visible:ring-emerald-300/20 placeholder:text-slate-600";
}

interface ExamEditorProps {
  exam: PlannerExamDraft;
  index: number;
  subjects: Subject[];
  onChange: (id: string, patch: Partial<PlannerExamDraft>) => void;
  onRemove: (id: string) => void;
  topics: PlannerTopic[] | undefined;
  loadingTopics: boolean;
  topicNotice?: string;
  topicError?: string;
  onGenerateTopics: () => void;
  onTopicsChange: (topics: PlannerTopic[]) => void;
}

function ExamEditor({ exam, index, subjects, onChange, onRemove, topics, loadingTopics, topicNotice, topicError, onGenerateTopics, onTopicsChange }: ExamEditorProps) {
  return (
    <fieldset className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
      <legend className="px-2 text-sm font-semibold text-slate-200">Exam {index + 1}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-400">Exam name
          <input className={fieldClass()} value={exam.name} maxLength={120} onChange={(event) => onChange(exam.id, { name: event.target.value })} placeholder="e.g. Calculus midterm" />
        </label>
        <label className="text-xs font-medium text-slate-400">Exam date
          <input className={fieldClass()} type="date" value={exam.date} onChange={(event) => onChange(exam.id, { date: event.target.value })} />
        </label>
        <label className="text-xs font-medium text-slate-400 sm:col-span-2">Subject
          <select className={fieldClass()} value={exam.subjectId} onChange={(event) => onChange(exam.id, { subjectId: event.target.value })}>
            <option value="">Choose a subject</option>
            {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-400 sm:col-span-2">Syllabus
          <textarea className={`${fieldClass()} min-h-36 resize-y leading-6`} value={exam.syllabusText} maxLength={8_000} onChange={(event) => onChange(exam.id, { syllabusText: event.target.value })} placeholder={"Paste your topics, one per line.\nLimits and continuity\nDerivatives and applications\nIntegration"} aria-describedby={`syllabus-count-${exam.id}`} />
          <span id={`syllabus-count-${exam.id}`} className="mt-1 block text-right text-[11px] text-slate-500">{exam.syllabusText.length.toLocaleString()} / 8,000 characters · one topic per line</span>
        </label>
      </div>
      <PlannerTopicEditor
        topics={topics}
        loading={loadingTopics}
        notice={topicNotice}
        error={topicError}
        canGenerate={Boolean(exam.name.trim() && exam.subjectId && exam.syllabusText.trim())}
        onGenerate={onGenerateTopics}
        onChange={onTopicsChange}
      />
      <button type="button" onClick={() => onRemove(exam.id)} className="mt-3 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300">Remove exam</button>
    </fieldset>
  );
}

export function PlannerDashboard() {
  const studyTheme = useStudyTheme();
  const skyPalette = computeSkyPalette(0.3);
  const workspace = useSyncExternalStore(subscribePlanner, getPlannerSnapshot, getServerPlannerSnapshot);
  const subjects = useSyncExternalStore(subscribeSubjects, getSubjectsSnapshot, getServerSubjectsSnapshot);
  const [draft, setDraft] = useState<PlannerConfig | null>(null);
  const storedTopicsByExam = workspace?.topicsByExam ?? workspace?.plan?.input.topicsByExam ?? {};
  const [topicDrafts, setTopicDrafts] = useState<Record<string, PlannerTopic[]> | null>(null);
  const [topicNotices, setTopicNotices] = useState<Record<string, string>>({});
  const [topicErrors, setTopicErrors] = useState<Record<string, string>>({});
  const [loadingTopics, setLoadingTopics] = useState<Record<string, boolean>>({});
  const config: PlannerConfig = draft ?? (workspace ? {
    exams: workspace.exams,
    availableHoursByWeekday: workspace.availableHoursByWeekday,
    blockMinutes: workspace.blockMinutes,
    weakSubjectIds: workspace.weakSubjectIds,
  } : { exams: [], availableHoursByWeekday: INITIAL_HOURS, blockMinutes: 25, weakSubjectIds: [] });
  const [newSubjectName, setNewSubjectName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { exams, hours, blockMinutes, weakSubjectIds } = {
    exams: config.exams,
    hours: config.availableHoursByWeekday,
    blockMinutes: config.blockMinutes,
    weakSubjectIds: config.weakSubjectIds,
  };
  const incompleteExamCount = exams.filter((exam) => !exam.name.trim() || !exam.date || !exam.subjectId).length;

  function updateExam(id: string, patch: Partial<PlannerExamDraft>) {
    setDraft((current) => ({ ...(current ?? config), exams: (current ?? config).exams.map((exam) => exam.id === id ? { ...exam, ...patch } : exam) }));
    setError(null);
  }

  function updateTopics(examId: string, topics: PlannerTopic[]) {
    setTopicDrafts((current) => ({ ...(current ?? storedTopicsByExam), [examId]: topics }));
  }

  async function generateTopics(exam: PlannerExamDraft) {
    const subject = subjects.find((item) => item.id === exam.subjectId);
    if (!exam.name.trim() || !subject || !exam.syllabusText.trim()) {
      setTopicErrors((current) => ({ ...current, [exam.id]: "Add an exam name, subject, and syllabus before generating topics." }));
      return;
    }
    setLoadingTopics((current) => ({ ...current, [exam.id]: true }));
    setTopicErrors((current) => ({ ...current, [exam.id]: "" }));
    setTopicNotices((current) => ({ ...current, [exam.id]: "" }));
    try {
      const response = await fetch("/api/planner/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examName: exam.name.trim(), subjectName: subject.name, syllabusText: exam.syllabusText }),
      });
      let result: unknown;
      try {
        result = await response.json();
      } catch {
        throw new Error("The topic service returned an unreadable response. Try again.");
      }
      if (!response.ok) {
        const serverMessage = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string" ? result.error : "Topic generation failed. Try again.";
        throw new Error(serverMessage);
      }
      const payload = result as { topics?: unknown; notice?: unknown };
      const validTopics = Array.isArray(payload.topics) && payload.topics.length > 0 && payload.topics.length <= 40 && payload.topics.every((topic) =>
        typeof topic === "object" && topic !== null && "name" in topic && typeof topic.name === "string" && topic.name.trim().length > 0 && topic.name.length <= 200 &&
        "weight" in topic && typeof topic.weight === "number" && Number.isInteger(topic.weight) && topic.weight >= 1 && topic.weight <= 5 &&
        "estimatedBlocks" in topic && typeof topic.estimatedBlocks === "number" && Number.isInteger(topic.estimatedBlocks) && topic.estimatedBlocks >= 1 && topic.estimatedBlocks <= 1_000,
      );
      if (!validTopics) throw new Error("The topic service returned suggestions in an unexpected format. Try again.");
      const topics = payload.topics as PlannerTopic[];
      setTopicDrafts((current) => ({ ...(current ?? storedTopicsByExam), [exam.id]: topics }));
      setTopicNotices((current) => ({ ...current, [exam.id]: typeof payload.notice === "string" ? payload.notice : "Suggestions are ready. Review and edit them before building the plan." }));
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "Topic generation failed. Try again.";
      const hasExistingTopics = Boolean(topicDrafts?.[exam.id] ?? storedTopicsByExam[exam.id]);
      if (!hasExistingTopics) {
        const fallback = syllabusLineTopics(exam.syllabusText);
        if (fallback.topics.length > 0) {
          setTopicDrafts((current) => ({ ...(current ?? storedTopicsByExam), [exam.id]: fallback.topics }));
          setTopicNotices((current) => ({ ...current, [exam.id]: `${reason} Using syllabus lines so you can edit and continue.${fallback.truncated ? " Only the first 40 lines are shown." : ""}` }));
        }
      }
      setTopicErrors((current) => ({ ...current, [exam.id]: reason }));
    } finally {
      setLoadingTopics((current) => ({ ...current, [exam.id]: false }));
    }
  }

  function addSubject() {
    const name = newSubjectName.trim();
    if (!name) return;
    const existing = subjects.find((subject) => subject.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (!existing) createSubject(name, "#6ee7b7");
    setNewSubjectName("");
    setMessage(existing ? `“${existing.name}” is already in your subjects.` : `Added “${name}” to your subjects.`);
  }

  function buildPlan() {
    setMessage(null);
    setError(null);
    if (config.exams.length === 0) {
      setError("Add at least one exam before building your plan.");
      return;
    }
    if (incompleteExamCount > 0) {
      setError("Give each exam a name, date, and subject first.");
      return;
    }
    if (config.exams.some((exam) => exam.syllabusText.length > 8_000)) {
      setError("Each syllabus must be 8,000 characters or fewer.");
      return;
    }

    const topicsByExam: Record<string, PlannerTopic[]> = {};
    for (const exam of config.exams) {
      topicsByExam[exam.id] = topicDrafts?.[exam.id] ?? storedTopicsByExam[exam.id] ?? syllabusLineTopics(exam.syllabusText).topics;
    }
    if (config.exams.some((exam) => !topicsByExam[exam.id].length || topicsByExam[exam.id].some((topic) => !topic.name.trim()))) {
      setError("Each exam needs at least one topic with a name. Generate or add topics before building the plan.");
      return;
    }
    const plan = allocate({
      exams: config.exams.map(({ id, name, subjectId, date }) => ({ id, name: name.trim(), subjectId, date })),
      topicsByExam,
      availableHoursByWeekday: config.availableHoursByWeekday,
      blockMinutes: config.blockMinutes,
      startDate: localDateString(),
      bufferDaysBeforeExam: 1,
      weakSubjectIds: config.weakSubjectIds,
    });
    const next: PlannerWorkspace = { version: 1, ...config, topicsByExam, plan };
    if (!savePlannerWorkspace(next)) {
      setError("Your plan couldn’t be saved in this browser. Check available storage and try again.");
      return;
    }
    setDraft(null);
    setMessage("Plan built and saved on this device.");
  }

  function toggleBlock(id: string, done: boolean) {
    if (!workspace?.plan) return;
    const nextPlan = { ...workspace.plan, blocks: workspace.plan.blocks.map((block) => block.id === id ? { ...block, done } : block) };
    if (!savePlannerWorkspace({ ...workspace, plan: nextPlan })) setError("The change couldn’t be saved. Your previous plan is still stored.");
    else setError(null);
  }

  function toggleWeakSubject(subjectId: string, checked: boolean) {
    setDraft((current) => {
      const existing = current ?? config;
      return { ...existing, weakSubjectIds: checked ? [...new Set([...existing.weakSubjectIds, subjectId])] : existing.weakSubjectIds.filter((id) => id !== subjectId) };
    });
  }

  return (
    <>
    <SkyBackground palette={skyPalette} theme={studyTheme.theme} />
    <main className="app-page-main relative min-h-screen px-4 pb-14 pt-6 text-slate-100 sm:px-6 sm:pt-9">
      <div className="mx-auto w-full max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="rounded-lg text-sm text-slate-400 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300">← Back to Focusroom</Link>
          <span className="rounded-full border border-emerald-200/15 bg-emerald-200/[0.06] px-3 py-1.5 text-xs text-emerald-100/80">Made for steady progress</span>
        </header>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,0.86fr)]">
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-200/75">Study planner</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Make a plan that feels doable.</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">Add an exam, paste the syllabus and choose your study rhythm. Your plan stays on this device, and you can adjust it whenever you need.</p>
              <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-500">Quick guide: add the exam and subject, paste one topic per line, set your daily study hours, then build. Focusroom spreads learning and review sessions before the exam.</p>
            </div>

            <section className="space-y-4 rounded-3xl border border-white/10 bg-slate-950/45 p-4 shadow-[0_20px_70px_-42px_rgba(0,0,0,.8)] sm:p-6" aria-labelledby="planner-setup-heading">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">01 · Exams</p><h2 id="planner-setup-heading" className="mt-1 text-lg font-semibold text-white">What are you preparing for?</h2></div>
                <button type="button" onClick={() => setDraft((current) => ({ ...(current ?? config), exams: [...(current ?? config).exams, createDraft()] }))} className="rounded-full border border-emerald-200/20 bg-emerald-200/[0.07] px-3.5 py-2 text-xs font-medium text-emerald-100 transition hover:bg-emerald-200/[0.13] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300">+ Add exam</button>
              </div>

              {exams.length === 0 ? <div className="rounded-2xl border border-dashed border-white/12 px-4 py-7 text-center text-sm text-slate-500">Start with one exam. You can add more whenever you like.</div> : (
                <div className="space-y-3">{exams.map((exam, index) => (
                  <ExamEditor
                    key={exam.id}
                    exam={exam}
                    index={index}
                    subjects={subjects}
                    onChange={updateExam}
                    onRemove={(id) => setDraft((current) => ({ ...(current ?? config), exams: (current ?? config).exams.filter((item) => item.id !== id) }))}
                    topics={topicDrafts?.[exam.id] ?? storedTopicsByExam[exam.id]}
                    loadingTopics={loadingTopics[exam.id] ?? false}
                    topicNotice={topicNotices[exam.id]}
                    topicError={topicErrors[exam.id]}
                    onGenerateTopics={() => void generateTopics(exam)}
                    onTopicsChange={(topics) => updateTopics(exam.id, topics)}
                  />
                ))}</div>
              )}

              <div className="flex flex-col gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 sm:flex-row">
                <label className="sr-only" htmlFor="planner-new-subject">New subject name</label>
                <input id="planner-new-subject" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-100 outline-none focus-visible:border-emerald-300/60 focus-visible:ring-2 focus-visible:ring-emerald-300/20 placeholder:text-slate-600" value={newSubjectName} onChange={(event) => setNewSubjectName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addSubject(); } }} placeholder="Need a subject? Add one" maxLength={80} />
                <button type="button" onClick={addSubject} disabled={!newSubjectName.trim()} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300">Create subject</button>
              </div>
              {subjects.length === 0 && <p className="text-xs leading-5 text-amber-100/75">Create a subject above before adding an exam. It will also appear in Focusroom.</p>}
            </section>

            <section className="rounded-3xl border border-white/10 bg-slate-950/45 p-4 sm:p-6" aria-labelledby="planner-rhythm-heading">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">02 · Your rhythm</p>
              <h2 id="planner-rhythm-heading" className="mt-1 text-lg font-semibold text-white">Choose a pace that fits.</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-400">Focus block length
                  <select className={fieldClass()} value={blockMinutes} onChange={(event) => setDraft((current) => ({ ...(current ?? config), blockMinutes: Number(event.target.value) }))}>
                    {[15, 20, 25, 30, 45, 50, 60].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
                  </select>
                </label>
                <p className="self-end text-xs leading-5 text-slate-500">Hours below set the daily capacity. We’ll keep the day before each exam lighter for review.</p>
              </div>
              <fieldset className="mt-5">
                <legend className="text-xs font-medium text-slate-300">Available study hours each day</legend>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {WEEKDAYS.map(({ index, label }) => (
                    <label key={index} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5 text-xs text-slate-400">{label}
                      <span className="mt-1.5 flex items-center gap-2"><input aria-label={`${label} available study hours`} type="number" min="0" max="24" step="0.5" value={hours[index] ?? 0} onChange={(event) => setDraft((current) => ({ ...(current ?? config), availableHoursByWeekday: { ...(current ?? config).availableHoursByWeekday, [index]: Math.min(24, Math.max(0, Number(event.target.value) || 0)) } }))} className="w-full min-w-0 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-2 text-sm text-slate-100 outline-none focus-visible:border-emerald-300/60 focus-visible:ring-2 focus-visible:ring-emerald-300/20" /> <span>h</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-5">
                <legend className="text-xs font-medium text-slate-300">Give extra weight to subjects you find challenging</legend>
                {subjects.length === 0 ? <p className="mt-2 text-xs text-slate-500">Your subjects will appear here after you add one.</p> : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {subjects.map((subject) => (
                      <label key={subject.id} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/[0.025] px-3 py-2 text-xs text-slate-300 transition has-[:checked]:border-emerald-200/30 has-[:checked]:bg-emerald-200/[0.07] has-[:checked]:text-emerald-100">
                        <input type="checkbox" checked={weakSubjectIds.includes(subject.id)} onChange={(event) => toggleWeakSubject(subject.id, event.target.checked)} className="size-3.5 accent-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300" />
                        <span>{subject.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>

              {error && <p className="rounded-xl border border-rose-200/20 bg-rose-200/[0.06] px-3.5 py-2.5 text-sm text-rose-100/90" role="alert">{error}</p>}
              {message && <p className="rounded-xl border border-emerald-200/15 bg-emerald-200/[0.05] px-3.5 py-2.5 text-sm text-emerald-100/85" role="status">{message}</p>}
              <button type="button" onClick={buildPlan} disabled={subjects.length === 0} className="w-full rounded-xl bg-emerald-300 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_8px_30px_-12px_rgba(110,231,183,.6)] transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200">Build &amp; save my plan</button>
              {incompleteExamCount > 0 && exams.length > 0 && <p className="text-center text-xs text-slate-500">Finish each exam’s name, date, and subject to build your plan.</p>}
            </section>
          </div>

          <div className="space-y-6 lg:sticky lg:top-6">
            <PlannerPlanView workspace={workspace} subjects={subjects} onToggleBlock={toggleBlock} />
            <p className="text-center text-xs leading-5 text-slate-600">Your exam and syllabus details stay in this browser’s local storage.</p>
          </div>
        </div>
      </div>
    </main>
    </>
  );
}
