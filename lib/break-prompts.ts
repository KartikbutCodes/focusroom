export const BREAK_MICRO_PROMPTS = [
  "Stretch gently and let your shoulders drop.",
  "Take a few sips of water.",
  "Look about 20 feet away for 20 seconds.",
  "Take three slow, easy breaths.",
] as const;

export function getBreakMicroPrompt(completedFocusCount: number): string {
  const index = Number.isFinite(completedFocusCount)
    ? Math.max(0, Math.floor(completedFocusCount)) % BREAK_MICRO_PROMPTS.length
    : 0;
  return BREAK_MICRO_PROMPTS[index];
}
