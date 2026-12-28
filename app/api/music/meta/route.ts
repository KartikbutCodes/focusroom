import { isValidYouTubeVideoId } from "@/lib/music/parse-source";

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 30;
const requestTimesByClient = new Map<string, number[]>();

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

// Best-effort only: serverless instances do not share this in-memory limit.
function isRateLimited(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientKey = (
    forwarded ||
    request.headers.get("x-real-ip") ||
    "unknown"
  ).slice(0, 80);
  const now = Date.now();
  const recent = (requestTimesByClient.get(clientKey) ?? []).filter(
    (time) => now - time < RATE_WINDOW_MS,
  );
  if (recent.length >= RATE_LIMIT) {
    requestTimesByClient.set(clientKey, recent);
    return true;
  }
  requestTimesByClient.set(clientKey, [...recent, now]);

  if (requestTimesByClient.size > 2_000) {
    for (const [key, times] of requestTimesByClient) {
      if (times.every((time) => now - time >= RATE_WINDOW_MS)) {
        requestTimesByClient.delete(key);
      }
    }
    while (requestTimesByClient.size > 2_000) {
      const oldestKey = requestTimesByClient.keys().next().value;
      if (oldestKey === undefined) break;
      requestTimesByClient.delete(oldestKey);
    }
  }
  return false;
}

export async function GET(request: Request): Promise<Response> {
  const videoId = new URL(request.url).searchParams.get("id");
  if (!isValidYouTubeVideoId(videoId)) {
    return jsonError("Use a valid YouTube video ID.", 400);
  }
  if (isRateLimited(request)) {
    return jsonError("Too many music requests. Wait a minute and try again.", 429);
  }

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oembedUrl = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5_000);

  try {
    const response = await fetch(oembedUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      return jsonError("This video can't be added.", 422);
    }

    const result: unknown = await response.json();
    if (
      typeof result !== "object" ||
      result === null ||
      Array.isArray(result) ||
      !("title" in result) ||
      typeof result.title !== "string" ||
      !result.title.trim()
    ) {
      return jsonError("This video can't be added.", 422);
    }

    return Response.json({ title: result.title.trim().slice(0, 120) });
  } catch {
    return jsonError("This video can't be added.", 422);
  } finally {
    clearTimeout(timeoutId);
  }
}
