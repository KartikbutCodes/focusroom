"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase";
import {
  normalizeGroupQueueItems,
  orderGroupQueue,
  type GroupQueueItem,
} from "@/lib/music/queue-order";
import { isValidYouTubeVideoId } from "@/lib/music/parse-source";

const VOTE_PAGE_SIZE = 1_000;

function isBoundedId(value: string): boolean {
  return value.length > 0 && value.length <= 128;
}

function getErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const code = (error as Record<string, unknown>).code;
  return typeof code === "string" ? code : null;
}

export async function listGroupQueue(
  groupId: string,
): Promise<GroupQueueItem[]> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  if (!isBoundedId(groupId)) throw new Error("That group could not be found.");

  const { data: queueRows, error: queueError } = await client
    .from("group_queue")
    .select("id,group_id,video_id,title,added_by,played,created_at")
    .eq("group_id", groupId)
    .eq("played", false)
    .order("created_at", { ascending: true })
    .limit(100);
  if (queueError) throw queueError;

  const validatedRows = normalizeGroupQueueItems(queueRows, [], groupId);
  if (validatedRows.length === 0) return [];
  const queueIds = validatedRows.map((item) => item.id);
  const voteRows: unknown[] = [];

  for (let offset = 0; ; offset += VOTE_PAGE_SIZE) {
    const { data, error } = await client
      .from("group_queue_votes")
      .select("queue_id,user_id")
      .in("queue_id", queueIds)
      .order("queue_id", { ascending: true })
      .order("user_id", { ascending: true })
      .range(offset, offset + VOTE_PAGE_SIZE - 1);
    if (error) throw error;
    voteRows.push(...(data ?? []));
    if (!data || data.length < VOTE_PAGE_SIZE) break;
  }

  return orderGroupQueue(
    normalizeGroupQueueItems(queueRows, voteRows, groupId),
  );
}

export async function addGroupQueueItem(
  groupId: string,
  videoId: string,
  title: string,
  userId: string,
): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  if (
    !isBoundedId(groupId) ||
    !isBoundedId(userId) ||
    !isValidYouTubeVideoId(videoId) ||
    title.trim().length === 0 ||
    title.length > 120
  ) {
    throw new Error("This video can't be added.");
  }

  const { error } = await client.from("group_queue").insert({
    group_id: groupId,
    video_id: videoId,
    title: title.trim(),
    added_by: userId,
  });
  if (error) throw error;
}

export async function setGroupQueueVote(
  queueId: string,
  userId: string,
  hasVoted: boolean,
): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  if (!isBoundedId(queueId) || !isBoundedId(userId)) {
    throw new Error("That vote could not be changed.");
  }

  if (hasVoted) {
    const { error } = await client
      .from("group_queue_votes")
      .delete()
      .eq("queue_id", queueId)
      .eq("user_id", userId);
    if (error) throw error;
    return;
  }

  const { error } = await client.from("group_queue_votes").insert({
    queue_id: queueId,
    user_id: userId,
  });
  if (error && getErrorCode(error) !== "23505") throw error;
}

export async function removeGroupQueueItem(
  groupId: string,
  queueId: string,
): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  if (!isBoundedId(groupId) || !isBoundedId(queueId)) {
    throw new Error("That song is no longer waiting in the queue.");
  }

  const { data, error } = await client
    .from("group_queue")
    .delete()
    .eq("group_id", groupId)
    .eq("id", queueId)
    .select("id");
  if (error) throw error;
  if (!data?.length) {
    throw new Error("That song is no longer waiting in the queue.");
  }
}
