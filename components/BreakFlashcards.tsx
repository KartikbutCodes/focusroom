"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { parseFlashcards } from "@/lib/flashcards";
import {
  getNotesSnapshot,
  getServerNotesSnapshot,
  subscribeNotes,
} from "@/lib/storage";

interface BreakFlashcardsProps {
  subjectId: string | null;
  subjectName: string;
  breakStartedAt: number | null;
}

function cardOrderKey(seed: string, value: string): number {
  let hash = 2166136261;
  for (const character of `${seed}:${value}`) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  return hash;
}

export function BreakFlashcards({ subjectId, subjectName, breakStartedAt }: BreakFlashcardsProps) {
  const notes = useSyncExternalStore(
    subscribeNotes,
    getNotesSnapshot,
    getServerNotesSnapshot,
  );
  const content = subjectId ? notes[subjectId]?.content ?? "" : "";
  const cards = useMemo(() => parseFlashcards(content), [content]);
  const breakCards = useMemo(() => {
    return cards.slice().sort((left, right) =>
      cardOrderKey(`${subjectId ?? ""}:${breakStartedAt ?? 0}`, left.term) - cardOrderKey(`${subjectId ?? ""}:${breakStartedAt ?? 0}`, right.term),
    ).slice(0, 3);
  }, [cards, subjectId, breakStartedAt]);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});

  if (breakCards.length === 0) return null;

  return (
    <section
      aria-label={`Break flashcards for ${subjectName}`}
      className="w-full max-w-md rounded-2xl border border-emerald-200/15 bg-slate-950/55 p-4 backdrop-blur-xl"
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-semibold tracking-wide text-emerald-100">A few cards for your break</h2>
        <span className="text-[10px] text-slate-400">Tap to flip</span>
      </div>
      <div className="grid gap-2">
        {breakCards.map((card, index) => {
          const isFlipped = flipped[index] === true;
          return (
            <button
              key={`${card.term}-${index}`}
              type="button"
              aria-pressed={isFlipped}
              aria-label={isFlipped ? `Show term: ${card.term}` : `Show definition for ${card.term}`}
              onClick={() => setFlipped((current) => ({ ...current, [index]: !current[index] }))}
              className="min-h-16 rounded-xl border border-white/10 bg-white/[0.045] px-4 py-3 text-left transition-colors hover:border-emerald-200/30 hover:bg-emerald-300/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-200"
            >
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-emerald-200/65">
                {isFlipped ? "Definition" : "Term"}
              </span>
              <span className="block text-sm leading-relaxed text-slate-100">
                {isFlipped ? card.definition : card.term}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
