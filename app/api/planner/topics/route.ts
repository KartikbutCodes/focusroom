import { z } from "zod";
import { GeminiTopicProvider } from "@/lib/planner/llm";
import { mockPlannerTopics, parsePlannerTopics, syllabusLineTopics } from "@/lib/planner/topics";

const MAX_BODY_BYTES = 40 * 1_024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 10;
const requestSchema = z.object({
  examName: z.string().trim().min(1).max(120),
  subjectName: z.string().trim().min(1).max(80),
  syllabusText: z.string().trim().min(1).max(8_000),
}).strict();

// Best-effort only: serverless instances do not share this in-memory window.
const requestTimesByClient = new Map<string, number[]>();

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

function isRateLimited(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientKey = (forwarded || request.headers.get("x-real-ip") || "unknown").slice(0, 80);
  const now = Date.now();
  const recent = (requestTimesByClient.get(clientKey) ?? []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    requestTimesByClient.set(clientKey, recent);
    return true;
  }
  requestTimesByClient.set(clientKey, [...recent, now]);
  if (requestTimesByClient.size > 2_000) {
    for (const [key, times] of requestTimesByClient) {
      if (times.every((time) => now - time >= RATE_WINDOW_MS)) requestTimesByClient.delete(key);
    }
    while (requestTimesByClient.size > 2_000) {
      const oldestKey = requestTimesByClient.keys().next().value as string | undefined;
      if (!oldestKey) break;
      requestTimesByClient.delete(oldestKey);
    }
  }
  return false;
}

function fallbackResponse(syllabusText: string, reason: string): Response {
  const fallback = syllabusLineTopics(syllabusText);
  const truncation = fallback.truncated ? " Only the first 40 lines were used." : "";
  return Response.json({
    topics: fallback.topics,
    source: "fallback",
    notice: `${reason} We used syllabus lines instead.${truncation}`,
  });
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV === "production" && process.env.PLANNER_ENABLED !== "true") {
    return jsonError("Topic generation is disabled on this deployment.", 403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return jsonError("Send planner details as application/json.", 415);
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonError("The request is too large. Keep each syllabus under 8,000 characters.", 413);
  }
  if (isRateLimited(request)) return jsonError("Too many topic requests. Wait a minute and try again.", 429);

  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return jsonError("The request body could not be read.", 400);
  }
  if (new TextEncoder().encode(bodyText).byteLength > MAX_BODY_BYTES) {
    return jsonError("The request is too large. Keep each syllabus under 8,000 characters.", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return jsonError("The request body must be valid JSON.", 400);
  }
  const parsedRequest = requestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return jsonError("Add an exam name, subject, and syllabus of up to 8,000 characters.", 400);
  }

  const input = parsedRequest.data;
  const apiKey = process.env.LLM_API_KEY;
  if (process.env.PLANNER_MOCK === "true" || !apiKey) {
    return Response.json({
      topics: mockPlannerTopics(input.subjectName),
      source: "mock",
      notice: "Preview suggestions are sample topics. Add LLM_API_KEY and turn off PLANNER_MOCK to extract from this syllabus.",
    });
  }

  const modelSetting = process.env.LLM_MODEL?.trim();
  const model = modelSetting && /^[A-Za-z0-9._-]{1,120}$/.test(modelSetting) ? modelSetting : "gemini-3.8-flash";
  const provider = new GeminiTopicProvider(apiKey, model);
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const text = await provider.generateTopics(input, attempt === 1);
      const result = parsePlannerTopics(text);
      if (result.ok) return Response.json({ topics: result.topics, source: "llm" });
    }
    return fallbackResponse(input.syllabusText, "Suggestions could not be validated.");
  } catch {
    return fallbackResponse(input.syllabusText, "Topic extraction is temporarily unavailable.");
  }
}
