import Link from "next/link";

export function PlannerHomeCard() {
  return (
    <section className="planner-home-spotlight relative mt-3 flex flex-col gap-3 border-l-2 border-emerald-300/60 py-3 pl-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:pl-5">
      <div className="relative flex items-center gap-3.5">
        <span className="grid size-9 shrink-0 place-items-center text-emerald-200/85" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" className="size-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3.5" y="5" width="17" height="15" rx="3" />
            <path d="M8 3.5v3M16 3.5v3M3.5 9.5h17M8 13h.01M12 13h.01M16 13h.01M8 16h.01M12 16h.01" />
          </svg>
        </span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-200/70">Study planner</p>
          <h2 className="mt-0.5 text-sm font-semibold text-white sm:text-base">Give your next exam a clear path.</h2>
          <p className="mt-1 text-xs text-slate-400">Turn your syllabus into a simple day-by-day study plan.</p>
        </div>
      </div>
      <Link href="/planner" className="relative inline-flex min-h-10 items-center justify-start gap-2 self-start px-1 text-xs font-semibold text-emerald-100 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-reduce:transition-none sm:mt-0 sm:shrink-0 sm:self-auto">
        Make my plan
        <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
