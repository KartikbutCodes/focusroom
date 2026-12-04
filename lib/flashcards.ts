export interface Flashcard {
  term: string;
  definition: string;
}

const MAX_FLASHCARDS_PER_NOTE = 100;

export function parseFlashcards(content: string): Flashcard[] {
  const cards: Flashcard[] = [];
  for (const line of content.split(/\r?\n/)) {
    const normalized = line.trim().replace(/^(?:[-*+]\s+|\d+[.)]\s+)/, "");
    const separator = normalized.indexOf("::");
    if (separator < 0) continue;
    const term = normalized.slice(0, separator).trim();
    const definition = normalized.slice(separator + 2).trim();
    if (!term || !definition || term.length > 180 || definition.length > 1_200) {
      continue;
    }
    cards.push({ term, definition });
    if (cards.length >= MAX_FLASHCARDS_PER_NOTE) break;
  }
  return cards;
}

export function sampleFlashcards(
  cards: Flashcard[],
  limit = 3,
  random: () => number = Math.random,
): Flashcard[] {
  const pool = cards.slice();
  const count = Math.min(pool.length, Math.max(0, Math.floor(limit)));
  for (let index = 0; index < count; index += 1) {
    const candidate = random();
    const safeRandom = Number.isFinite(candidate)
      ? Math.min(0.999999999, Math.max(0, candidate))
      : 0;
    const swapIndex = index + Math.floor(safeRandom * (pool.length - index));
    [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
  }
  return pool.slice(0, count);
}
