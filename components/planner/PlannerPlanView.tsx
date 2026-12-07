import type { PlannerWorkspace, Subject } from "@/lib/types";

interface PlannerPlanViewProps {
  workspace: PlannerWorkspace | null;
  subjects: Subject[];
  onToggleBlock: (id: string, done: boolean) => void;
}

function formatDay(dateValue: string): string {
  const [year, month, day] = dateValue.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(year, month - 1, day, 12));
}

function describeWarning(warning: NonNullable<PlannerWorkspace["plan"]>["warnings"][number]): string {
  const count = warning.count;
  const kind = warning.kind === "revise" ? "review" : "study";
  const sessions = `${count} ${kind} session${count === 1 ? "" : "s"} for “${warning.topic}”`;
  if (warning.reason === "capacity") return `${sessions} couldn’t fit because that day is already full.`;
  if (warning.reason === "buffer-capacity") return `${sessions} couldn’t fit on the lighter day before the exam.`;
  if (warning.reason === "no-study-days") return `${sessions} couldn’t fit before the exam date.`;
  return `${sessions} needs a quick check in your plan.`;
}

export function PlannerPlanView({ workspace, subjects, onToggleBlock }: PlannerPlanViewProps) {
  if (!workspace?.plan) {
    return (
      <section className="rounded-3xl border border-white/10 bg-slate-950/45 p-6 shadow-[0_20px_70px_-42px_rgba(0,0,0,.8)] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200/75">Your roadmap</p>
        <h2 className="mt-2 text-xl font-semibold text-white">Your study days, with room to breathe.</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Add an exam and a few syllabus lines, then build a plan. Focusroom will spread learning and review blocks across the time you have.</p>
      </section>
    );
  }

  const { blocks, warnings } = workspace.plan;
  const missedReviewCount = warnings.filter((warning) => warning.kind === "revise").reduce((sum, warning) => sum + warning.count, 0);
  const grouped = new Map<string, typeof blocks>();
  for (const block of blocks) grouped.set(block.date, [...(grouped.get(block.date) ?? []), block]);
  const days = [...grouped.entries()].sort(([left], [right]) => left.localeCompare(right));

  return (
    <section className="space-y-5" aria-labelledby="planner-roadmap-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-200/75">Your roadmap</p>
          <h2 id="planner-roadmap-heading" className="mt-2 text-xl font-semibold text-white">A little progress, day by day.</h2>
        </div>
        <p className="text-sm text-slate-400">{blocks.filter((block) => block.done).length} of {blocks.length} blocks complete</p>
      </div>

      {warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-200/20 bg-amber-200/[0.06] p-4" role="status">
          <h3 className="text-sm font-semibold text-amber-100">{missedReviewCount > 0 ? "Some review sessions need more room" : "Some study sessions need more room"}</h3>
          <p className="mt-1.5 text-sm leading-6 text-amber-100/80">
            Add a little more study time or choose shorter focus blocks to fit more sessions.
          </p>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-amber-100/70">
            {warnings.map((warning, index) => <li key={`${warning.examId}-${warning.topic}-${index}`}>{describeWarning(warning)}</li>)}
          </ul>
        </div>
      )}

      {days.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-sm leading-6 text-slate-400">No blocks fit the available time before these exams. Try adding study hours or checking the exam dates.</p>
      ) : (
        <div className="space-y-3">
          {days.map(([date, dayBlocks]) => (
            <section key={date} className="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40">
              <h3 className="border-b border-white/[0.07] px-4 py-3 text-sm font-medium text-slate-200">{formatDay(date)}</h3>
              <ul className="divide-y divide-white/[0.06]">
                {dayBlocks.map((block) => {
                  const subject = subjects.find((candidate) => candidate.id === block.subjectId);
                  return (
                    <li key={block.id} className="flex items-start gap-3 px-4 py-3.5">
                      <input
                        aria-label={`Mark ${block.topic} ${block.kind} block${subject ? ` for ${subject.name}` : ""} on ${formatDay(date)} as complete`}
                        type="checkbox"
                        checked={block.done}
                        onChange={(event) => onToggleBlock(block.id, event.target.checked)}
                        className="mt-1 size-4 shrink-0 accent-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                      />
                      <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: subject?.color ?? "#94a3b8" }} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium ${block.done ? "text-slate-500 line-through" : "text-slate-100"}`}>{block.topic}</p>
                        <p className="mt-1 text-xs text-slate-500">{subject?.name ?? "Subject removed"} <span aria-hidden="true">·</span> {block.kind === "learn" ? "Learn" : "Review"}</p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${block.kind === "learn" ? "border-indigo-200/15 bg-indigo-300/[0.08] text-indigo-100/80" : "border-violet-200/15 bg-violet-300/[0.08] text-violet-100/80"}`}>
                        {block.kind === "learn" ? "Learn" : "Revise"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
