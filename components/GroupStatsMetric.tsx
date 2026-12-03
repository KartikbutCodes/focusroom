export function GroupStatsMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/5 px-3 py-3">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums text-slate-100">
        {value}
      </p>
    </div>
  );
}
