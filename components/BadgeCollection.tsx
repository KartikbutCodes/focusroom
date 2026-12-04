"use client";

import type { BadgeId, ProgressBadge } from "@/lib/progress";

interface BadgeCollectionProps {
  badges: ProgressBadge[];
  selectedTitle: BadgeId | null;
  onSelectTitle: (title: BadgeId | null) => void;
}

function progressLabel(badge: ProgressBadge): string {
  const current = Math.min(badge.current, badge.target);
  if (badge.id === "hours-10" || badge.id === "hours-50") {
    return `${current.toFixed(1)} / ${badge.target} hours`;
  }
  return `${Math.floor(current)} / ${badge.target}`;
}

export function BadgeCollection({ badges, selectedTitle, onSelectTitle }: BadgeCollectionProps) {
  const earned = badges.filter((badge) => badge.earned);
  const activeTitle = earned.find((badge) => badge.id === selectedTitle);

  return (
    <section
      aria-labelledby="badge-collection-title"
      className="rounded-2xl border border-white/12 bg-slate-950/45 p-5 backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="badge-collection-title" className="text-sm font-semibold text-white">
            Badges &amp; titles
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-300/75">
            Earned from your sessions and local study streaks.
          </p>
        </div>
        <label className="flex min-w-48 flex-col gap-1.5 text-xs text-slate-300">
          Title shown with your nickname
          <select
            value={activeTitle?.id ?? ""}
            onChange={(event) => onSelectTitle((event.currentTarget.value || null) as BadgeId | null)}
            disabled={earned.length === 0}
            className="rounded-xl border border-white/12 bg-slate-950/80 px-3 py-2 text-sm text-white disabled:opacity-60"
          >
            <option value="">No title selected</option>
            {earned.map((badge) => (
              <option key={badge.id} value={badge.id}>{badge.title}</option>
            ))}
          </select>
        </label>
      </div>

      <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {badges.map((badge) => (
          <li
            key={badge.id}
            className={`rounded-xl border p-3 ${badge.earned
              ? "border-emerald-300/25 bg-emerald-300/8"
              : "border-white/8 bg-white/[0.025]"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className={`text-xs font-semibold ${badge.earned ? "text-emerald-100" : "text-slate-200"}`}>
                {badge.title}
              </h3>
              <span className="text-[10px] font-medium text-slate-400">
                {badge.earned ? "Earned" : progressLabel(badge)}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {badge.description}
            </p>
            <progress
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full accent-emerald-300"
              aria-label={`${badge.title} progress`}
              max={badge.target}
              value={Math.min(badge.current, badge.target)}
            />
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite">
        {activeTitle ? `${activeTitle.title} selected as your title.` : "No badge title selected."}
      </p>
    </section>
  );
}
