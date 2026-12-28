import type { MusicSource } from "@/lib/types";

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_SOURCE_LENGTH = 2_048;
const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

export function isValidYouTubeVideoId(value: unknown): value is string {
  return typeof value === "string" && VIDEO_ID_PATTERN.test(value);
}

export function parseMusicSource(input: string): MusicSource | null {
  if (typeof input !== "string" || input.length > MAX_SOURCE_LENGTH) return null;
  const value = input.trim();
  if (!value) return null;

  const hasScheme = /^[A-Za-z][A-Za-z0-9+.-]*:/.test(value);
  if (hasScheme && !/^https?:\/\//i.test(value)) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }

  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    !ALLOWED_HOSTS.has(url.hostname.toLowerCase()) ||
    url.username ||
    url.password
  ) {
    return null;
  }

  const listId = url.searchParams.get("list");
  if (
    listId !== null &&
    (url.pathname === "/playlist" || url.pathname === "/watch")
  ) {
    return PLAYLIST_ID_PATTERN.test(listId)
      ? { type: "playlist", playlistId: listId }
      : null;
  }

  let videoId: string | null = null;
  const host = url.hostname.toLowerCase();
  if (host === "youtu.be" || host === "www.youtu.be") {
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length === 1) videoId = segments[0];
  } else if (url.pathname === "/watch") {
    videoId = url.searchParams.get("v");
  } else {
    const segments = url.pathname.split("/").filter(Boolean);
    if (
      segments.length === 2 &&
      (segments[0] === "embed" || segments[0] === "shorts")
    ) {
      videoId = segments[1];
    }
  }

  return videoId && isValidYouTubeVideoId(videoId)
    ? { type: "video", videoId }
    : null;
}
