import { isValidYouTubeVideoId } from "./parse-source.ts";

export interface GroupQueueItem {
  id: string;
  groupId: string;
  videoId: string;
  title: string;
  addedBy: string;
  createdAt: string;
  votes: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBoundedId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 128;
}

function normalizeQueueRow(
  value: unknown,
  groupId: string,
): Omit<GroupQueueItem, "votes"> | null {
  if (!isRecord(value)) return null;
  const title =
    typeof value.title === "string" ? value.title.trim() : "";
  if (
    !isBoundedId(value.id) ||
    value.group_id !== groupId ||
    !isBoundedId(value.group_id) ||
    !isValidYouTubeVideoId(value.video_id) ||
    typeof value.title !== "string" ||
    value.title.length > 120 ||
    title.length === 0 ||
    !isBoundedId(value.added_by) ||
    value.played !== false ||
    typeof value.created_at !== "string" ||
    value.created_at.length > 64 ||
    !Number.isFinite(Date.parse(value.created_at))
  ) {
    return null;
  }
  return {
    id: value.id,
    groupId,
    videoId: value.video_id,
    title,
    addedBy: value.added_by,
    createdAt: value.created_at,
  };
}

export function normalizeGroupQueueItems(
  rows: unknown,
  voteRows: unknown,
  groupId: string,
): GroupQueueItem[] {
  if (!Array.isArray(rows) || !isBoundedId(groupId)) return [];

  const items: Omit<GroupQueueItem, "votes">[] = [];
  const validIds = new Set<string>();
  for (const row of rows.slice(0, 100)) {
    const item = normalizeQueueRow(row, groupId);
    if (!item || validIds.has(item.id)) continue;
    validIds.add(item.id);
    items.push(item);
  }

  const votesByQueueId = new Map<string, Set<string>>();
  if (Array.isArray(voteRows)) {
    for (const vote of voteRows) {
      if (
        !isRecord(vote) ||
        typeof vote.queue_id !== "string" ||
        !validIds.has(vote.queue_id) ||
        !isBoundedId(vote.user_id)
      ) {
        continue;
      }
      let votes = votesByQueueId.get(vote.queue_id);
      if (!votes) {
        votes = new Set<string>();
        votesByQueueId.set(vote.queue_id, votes);
      }
      votes.add(vote.user_id);
    }
  }

  return items.map((item) => ({
    ...item,
    votes: [...(votesByQueueId.get(item.id) ?? [])],
  }));
}

export function orderGroupQueue(
  items: readonly GroupQueueItem[],
): GroupQueueItem[] {
  return [...items].sort((a, b) => {
    const voteDifference = b.votes.length - a.votes.length;
    if (voteDifference !== 0) return voteDifference;
    const timeDifference =
      Date.parse(a.createdAt) - Date.parse(b.createdAt);
    return timeDifference || a.id.localeCompare(b.id);
  });
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message.slice(0, 300).toLowerCase();
  if (!isRecord(error)) return "";
  return typeof error.message === "string"
    ? error.message.slice(0, 300).toLowerCase()
    : "";
}

export function groupQueueErrorMessage(error: unknown): string {
  const message = errorMessage(error);
  const hasFiveSongLimit =
    /\b(?:5|five)\b/.test(message) &&
    /\b(?:song|songs|track|tracks|queue|waiting)\b/.test(message) &&
    /\b(?:per|user|person|member|limit|maximum|max|at most)\b/.test(message);
  if (hasFiveSongLimit) {
    return "You can have up to 5 waiting songs at a time.";
  }

  const hasGroupQueueLimit =
    /\b(?:100|one hundred)\b/.test(message) &&
    /\b(?:group|queue|song|songs|track|tracks)\b/.test(message) &&
    /\b(?:limit|maximum|max|full|at most|exceed|more than|cannot|can't)\b/.test(
      message,
    );
  if (hasGroupQueueLimit) {
    return "This group has reached its 100-song waiting queue limit.";
  }

  return groupQueueFallback(error);
}

function groupQueueFallback(error: unknown): string {
  const message = errorMessage(error);
  if (
    /failed to fetch|fetch failed|network error|network request failed/.test(
      message,
    )
  ) {
    return "Can't reach the group music queue right now. Try again when you're connected.";
  }
  if (
    /42501|row-level security|permission denied|not authorized/.test(message)
  ) {
    return "You don't have permission to change this group's music queue.";
  }
  if (/23505|duplicate key/.test(message)) {
    return "That vote is already recorded.";
  }
  return "The group music request failed. Please try again.";
}
