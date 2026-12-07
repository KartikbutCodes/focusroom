import { z } from "zod";
import type { PlannerTopic } from "../types";

export const plannerTopicSchema = z.object({
  name: z.string().trim().min(1).max(200),
  weight: z.number().int().min(1).max(5),
  estimatedBlocks: z.number().int().min(1).max(1_000),
}).strict();

export const plannerTopicsSchema = z.array(plannerTopicSchema).min(1).max(40);

export type ParsedTopics =
  | { ok: true; topics: PlannerTopic[] }
  | { ok: false };

/** Parse an LLM response without trusting its formatting or shape. */
export function parsePlannerTopics(response: string): ParsedTopics {
  const cleaned = response.trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let value: unknown;
  try {
    value = JSON.parse(cleaned);
  } catch {
    return { ok: false };
  }
  const result = plannerTopicsSchema.safeParse(value);
  return result.success ? { ok: true, topics: result.data } : { ok: false };
}

export function syllabusLineTopics(syllabusText: string): { topics: PlannerTopic[]; truncated: boolean } {
  const lines = syllabusText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return {
    topics: lines.slice(0, 40).map((name) => ({ name: name.slice(0, 200), weight: 3, estimatedBlocks: 1 })),
    truncated: lines.length > 40,
  };
}

export function mockPlannerTopics(subjectName: string): PlannerTopic[] {
  const subject = subjectName.trim() || "the subject";
  return [
    { name: `${subject}: key ideas and definitions`, weight: 3, estimatedBlocks: 2 },
    { name: `${subject}: core methods and examples`, weight: 4, estimatedBlocks: 2 },
    { name: `${subject}: practice and review`, weight: 3, estimatedBlocks: 1 },
  ];
}
