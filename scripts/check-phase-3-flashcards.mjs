import assert from "node:assert/strict";
import { parseFlashcards, sampleFlashcards } from "../lib/flashcards.ts";

const cards = parseFlashcards([
  "Photosynthesis :: Converts light into chemical energy.",
  "- Mitosis :: Cell division",
  "3. Empty ::   ",
  ":: Missing term",
  "Not a card",
  "Term :: Definition :: with a second separator",
].join("\n"));
assert.deepEqual(cards, [
  { term: "Photosynthesis", definition: "Converts light into chemical energy." },
  { term: "Mitosis", definition: "Cell division" },
  { term: "Term", definition: "Definition :: with a second separator" },
]);
assert.equal(sampleFlashcards(cards, 0).length, 0);
assert.equal(sampleFlashcards(cards, 5, () => 0).length, 3);
assert.equal(new Set(sampleFlashcards(cards, 3, () => 0).map((card) => card.term)).size, 3);
assert.deepEqual(sampleFlashcards([], 3), []);
console.log("Phase 3 flashcard checks passed.");
