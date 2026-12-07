import type { PlannerTopic } from "@/lib/types";

interface PlannerTopicEditorProps {
  topics: PlannerTopic[] | undefined;
  loading: boolean;
  notice?: string;
  error?: string;
  canGenerate: boolean;
  onGenerate: () => void;
  onChange: (topics: PlannerTopic[]) => void;
}

export function PlannerTopicEditor({ topics, loading, notice, error, canGenerate, onGenerate, onChange }: PlannerTopicEditorProps) {
  function update(index: number, patch: Partial<PlannerTopic>) {
    if (!topics) return;
    onChange(topics.map((topic, topicIndex) => topicIndex === index ? { ...topic, ...patch } : topic));
  }

  return (
    <section className="mt-4 rounded-2xl border border-white/[0.08] bg-slate-950/35 p-3.5" aria-label="Topic suggestions">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-200">Syllabus topics</h3>
          <p className="mt-1 text-[11px] text-slate-500">Review and adjust these before building your plan.</p>
        </div>
        <button type="button" onClick={onGenerate} disabled={!canGenerate || loading} className="rounded-full border border-indigo-200/20 bg-indigo-200/[0.07] px-3 py-2 text-xs font-medium text-indigo-100 transition hover:bg-indigo-200/[0.12] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-200">
          {loading ? "Finding topics…" : topics?.length ? "Generate again" : "Generate topics"}
        </button>
      </div>

      {error && <p className="mt-3 rounded-xl border border-rose-200/20 bg-rose-200/[0.06] px-3 py-2 text-xs leading-5 text-rose-100/90" role="alert">{error}</p>}
      {notice && <p className="mt-3 rounded-xl border border-amber-200/15 bg-amber-200/[0.05] px-3 py-2 text-xs leading-5 text-amber-100/85" role="status">{notice}</p>}

      {topics && (
        <>
          <ul className="mt-3 space-y-2">
            {topics.map((topic, index) => (
              <li key={`${index}-${topic.name}`} className="grid gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 sm:grid-cols-[minmax(0,1fr)_116px_auto] sm:items-center">
                <label className="min-w-0 text-[11px] font-medium text-slate-500">
                  Topic {index + 1}
                  <input value={topic.name} maxLength={200} onChange={(event) => update(index, { name: event.target.value })} className="mt-1 block w-full rounded-lg border border-white/10 bg-slate-950/65 px-2.5 py-2 text-sm font-normal text-slate-100 outline-none focus-visible:border-emerald-300/60 focus-visible:ring-2 focus-visible:ring-emerald-300/20" />
                </label>
                <label className="text-[11px] font-medium text-slate-500">
                  Difficulty
                  <select aria-label={`Difficulty for topic ${index + 1}`} value={topic.weight} onChange={(event) => update(index, { weight: Number(event.target.value) })} className="mt-1 block w-full rounded-lg border border-white/10 bg-slate-950/65 px-2.5 py-2 text-sm font-normal text-slate-100 outline-none focus-visible:border-emerald-300/60 focus-visible:ring-2 focus-visible:ring-emerald-300/20">
                    {[1, 2, 3, 4, 5].map((weight) => <option key={weight} value={weight}>{weight} / 5</option>)}
                  </select>
                </label>
                <button type="button" onClick={() => onChange(topics.filter((_, topicIndex) => topicIndex !== index))} aria-label={`Remove topic ${index + 1}`} className="justify-self-start rounded-lg px-2.5 py-2 text-xs text-slate-500 transition hover:bg-rose-200/[0.06] hover:text-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300">Remove</button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">{topics.length} / 40 topics</p>
            <button type="button" disabled={topics.length >= 40} onClick={() => onChange([...topics, { name: "", weight: 3, estimatedBlocks: 1 }])} className="rounded-lg px-2.5 py-1.5 text-xs text-emerald-100/80 transition hover:bg-emerald-200/[0.06] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300">+ Add topic</button>
          </div>
        </>
      )}
    </section>
  );
}
