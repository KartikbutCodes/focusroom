"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase";

export interface StudyGroup {
  id: string;
  name: string;
  invite_code: string;
  owner_id: string;
}

export interface GroupMember {
  user_id: string;
  joined_at: string;
  nickname: string;
}

export interface GroupSessionInsert {
  id: string;
  group_id: string;
  started_at: string;
  focused_ms: number;
  completed: boolean;
}

export interface GroupSessionRow {
  user_id: string;
  started_at: string;
  focused_ms: number;
  completed: boolean;
  distractions: number | null;
  away_ms: number | null;
}

export interface GroupSessionsResult {
  sessions: GroupSessionRow[];
  metricsAvailable: boolean;
}

export interface GroupSessionWriteResult {
  success: boolean;
  rejected?: boolean;
  permissionDenied?: boolean;
  error?: string;
}

export function groupErrorMessage(error: unknown): string {
  const errorRecord =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : null;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : typeof errorRecord?.message === "string"
          ? errorRecord.message
          : typeof errorRecord?.error_description === "string"
            ? errorRecord.error_description
            : "";
  const code = typeof errorRecord?.code === "string" ? errorRecord.code : "";
  const lower = message.toLowerCase();
  if (
    lower.includes("invalid invite code") ||
    lower.includes("invite code")
  ) {
    return "That invite code is invalid.";
  }
  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("failed to fetch")
  ) {
    return "Can't reach Supabase right now. Try again when you're connected.";
  }
  if (
    code === "42501" ||
    lower.includes("row-level security") ||
    lower.includes("permission denied") ||
    lower.includes("not authorized")
  ) {
    return "You don't have permission to do that in this group.";
  }
  if (code === "23505" || lower.includes("duplicate key")) {
    return "That item already exists.";
  }
  if (
    code === "23514" ||
    lower.includes("violates check constraint") ||
    lower.includes("value too long")
  ) {
    return "One of the values is outside the allowed length or range.";
  }
  if (code === "PGRST116") {
    return "That group could not be found.";
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    getHttpStatus(error) === 429
  ) {
    return "Too many requests right now. Please wait a moment and try again.";
  }
  return "Something went wrong with the group request. Please try again.";
}

function sanitizeStudyGroup(value: unknown): StudyGroup | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    row.id.length === 0 ||
    row.id.length > 128 ||
    typeof row.name !== "string" ||
    row.name.length > 80 ||
    typeof row.invite_code !== "string" ||
    row.invite_code.length > 64 ||
    typeof row.owner_id !== "string" ||
    row.owner_id.length === 0 ||
    row.owner_id.length > 128
  ) {
    return null;
  }
  return {
    id: row.id,
    name: row.name.trim() || "Study group",
    invite_code: row.invite_code,
    owner_id: row.owner_id,
  };
}

function isMissingDistractionMetricsColumn(error: unknown): boolean {
  const record =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : null;
  const message =
    typeof record?.message === "string" ? record.message.toLowerCase() : "";
  const code = typeof record?.code === "string" ? record.code : "";
  return (
    (code === "42703" || code === "PGRST204") &&
    (message.includes("distractions") || message.includes("away_ms"))
  );
}

export async function createStudyGroup(name: string): Promise<string> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  const { data, error } = await client.rpc("create_group", {
    group_name: name,
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Group creation returned no ID.");
  return data;
}

export async function joinStudyGroup(code: string): Promise<string> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  const { data, error } = await client.rpc("join_group", {
    code: code.trim(),
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Joining returned no group ID.");
  return data;
}

export async function listStudyGroups(): Promise<StudyGroup[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];
  const { data, error } = await client
    .from("group_members")
    .select("groups(id,name,invite_code,owner_id)")
    .order("joined_at", { ascending: false });
  if (error) throw error;

  const groups: StudyGroup[] = [];
  const seen = new Set<string>();
  for (const row of data ?? []) {
    const rawGroup = Array.isArray(row.groups) ? row.groups[0] : row.groups;
    const group = sanitizeStudyGroup(rawGroup);
    if (group && !seen.has(group.id)) {
      seen.add(group.id);
      groups.push(group);
    }
  }
  return groups;
}

export async function getStudyGroup(id: string): Promise<StudyGroup | null> {
  const client = getSupabaseBrowserClient();
  if (!client) return null;
  const { data, error } = await client
    .from("groups")
    .select("id,name,invite_code,owner_id")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return sanitizeStudyGroup(data);
}

export async function listGroupMembers(
  groupId: string,
): Promise<GroupMember[]> {
  const client = getSupabaseBrowserClient();
  if (!client) return [];
  const { data, error } = await client
    .from("group_members")
    .select("user_id,joined_at,profiles(nickname)")
    .eq("group_id", groupId)
    .order("joined_at", { ascending: true });
  if (error) throw error;

  const members: GroupMember[] = [];
  for (const row of data ?? []) {
    if (
      !row ||
      typeof row.user_id !== "string" ||
      row.user_id.length === 0 ||
      row.user_id.length > 128 ||
      typeof row.joined_at !== "string" ||
      row.joined_at.length > 64
    ) {
      continue;
    }
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    const rawNickname =
      profile && typeof profile === "object" && typeof profile.nickname === "string"
        ? profile.nickname.trim().slice(0, 40)
        : "";
    members.push({
      user_id: row.user_id,
      joined_at: row.joined_at,
      nickname: rawNickname || "Member",
    });
  }
  return members;
}

export async function leaveStudyGroup(groupId: string): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw new Error("Sign in to leave this group.");
  const { error } = await client
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", user.id);
  if (error) throw error;
}

export async function removeGroupMember(
  groupId: string,
  userId: string,
): Promise<void> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  const { error } = await client.rpc("remove_member", {
    gid: groupId,
    uid: userId,
  });
  if (error) throw error;
}

export async function rotateGroupInviteCode(groupId: string): Promise<string> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  const { data, error } = await client.rpc("rotate_invite_code", {
    gid: groupId,
  });
  if (error) throw error;
  if (typeof data === "string" && data.trim()) {
    return data.trim();
  }
  const refreshed = await getStudyGroup(groupId);
  if (refreshed?.invite_code) return refreshed.invite_code;
  throw new Error("Could not load the new invite code.");
}

export async function listGroupSessions(
  groupId: string,
  options: { since?: string; completedOnly?: boolean } = {},
): Promise<GroupSessionsResult> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");
  const supabase = client;

  const batchSize = 1000;
  async function loadSessions(
    includeMetrics: boolean,
  ): Promise<GroupSessionRow[]> {
    const sessions: GroupSessionRow[] = [];
    for (let offset = 0; ; offset += batchSize) {
      const table = supabase.from("group_sessions");
      let query = (includeMetrics
        ? table.select(
            "user_id,started_at,focused_ms,completed,distractions,away_ms",
          )
        : table.select("user_id,started_at,focused_ms,completed"))
        .eq("group_id", groupId)
        .order("started_at", { ascending: false })
        .range(offset, offset + batchSize - 1);
      if (options.since) query = query.gte("started_at", options.since);
      if (options.completedOnly) query = query.eq("completed", true);
      const { data, error } = await query;
      if (error) throw error;
      for (const row of data ?? []) {
        if (
          !row ||
          typeof row.user_id !== "string" ||
          row.user_id.length === 0 ||
          row.user_id.length > 128 ||
          typeof row.started_at !== "string" ||
          row.started_at.length > 64 ||
          typeof row.focused_ms !== "number" ||
          !Number.isFinite(row.focused_ms) ||
          row.focused_ms < 0 ||
          typeof row.completed !== "boolean"
        ) {
          continue;
        }
        const rowWithMetrics =
          "distractions" in row && "away_ms" in row ? row : null;
        sessions.push({
          user_id: row.user_id,
          started_at: row.started_at,
          focused_ms: row.focused_ms,
          completed: row.completed,
          distractions:
            rowWithMetrics &&
            typeof rowWithMetrics.distractions === "number" &&
            Number.isFinite(rowWithMetrics.distractions) &&
            rowWithMetrics.distractions >= 0
              ? rowWithMetrics.distractions
              : null,
          away_ms:
            rowWithMetrics &&
            typeof rowWithMetrics.away_ms === "number" &&
            Number.isFinite(rowWithMetrics.away_ms) &&
            rowWithMetrics.away_ms >= 0
              ? rowWithMetrics.away_ms
              : null,
        });
      }
      if (!data || data.length < batchSize) return sessions;
    }
  }

  try {
    return {
      sessions: await loadSessions(true),
      metricsAvailable: true,
    };
  } catch (error: unknown) {
    if (!isMissingDistractionMetricsColumn(error)) throw error;
    return {
      sessions: await loadSessions(false),
      metricsAvailable: false,
    };
  }
}

function getErrorCode(error: unknown): string {
  const record =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : null;
  return typeof record?.code === "string" ? record.code : "";
}

function getErrorMessage(error: unknown): string {
  const record =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : null;
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return typeof record?.message === "string" ? record.message : "";
}

function getErrorMessageText(error: unknown): string {
  return getErrorMessage(error).toLowerCase();
}

function getHttpStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  const record = error as Record<string, unknown>;
  const context =
    typeof record.context === "object" && record.context !== null
      ? (record.context as Record<string, unknown>)
      : null;
  const response =
    typeof record.response === "object" && record.response !== null
      ? (record.response as Record<string, unknown>)
      : null;

  for (const value of [
    record.status,
    record.statusCode,
    context?.status,
    response?.status,
  ]) {
    const status =
      typeof value === "number"
        ? value
        : typeof value === "string"
          ? Number(value)
          : Number.NaN;
    if (Number.isInteger(status) && status >= 100 && status <= 599) {
      return status;
    }
  }
  return null;
}

function isPermissionDenied(
  error: unknown,
  responseStatus = getHttpStatus(error),
): boolean {
  return getErrorCode(error) === "42501" || responseStatus === 403;
}

function isNetworkError(error: unknown): boolean {
  const record =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : null;
  const code = getErrorCode(error);
  if (
    typeof record?.name === "string" &&
    record.name === "TypeError"
  ) {
    return true;
  }
  if (/^(ECONN|ETIMEDOUT|EAI_AGAIN|ENET)/i.test(code)) return true;
  return /failed to fetch|fetch failed|network error|network request failed|connection (?:reset|refused|timed out)/i.test(
    getErrorMessage(error),
  );
}

function isRateLimitError(
  error: unknown,
  responseStatus = getHttpStatus(error),
): boolean {
  if (responseStatus === 429) return true;
  const message = getErrorMessageText(error);
  return (
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("429")
  );
}

function shouldRetryGroupSessionError(
  error: unknown,
  responseStatus = getHttpStatus(error),
): boolean {
  if (isRateLimitError(error, responseStatus)) return false;
  const status = responseStatus;
  if (status === 0) return true;
  if (status !== null) {
    return status === 408 || status >= 500;
  }
  return isNetworkError(error);
}

function isDuplicateKeyError(error: unknown): boolean {
  return getErrorCode(error) === "23505";
}

function isRejectedRowError(error: unknown): boolean {
  const code = getErrorCode(error);
  const message = getErrorMessageText(error);
  if (
    code === "P0001" ||
    code === "23514" ||
    code === "23502" ||
    code === "23503" ||
    code.startsWith("22")
  ) {
    return true;
  }
  return (
    message.includes("future") ||
    message.includes("too old") ||
    message.includes("2 days") ||
    message.includes("impossibly long") ||
    message.includes("violates check constraint")
  );
}

export async function recordGroupSession(
  session: GroupSessionInsert,
): Promise<GroupSessionWriteResult> {
  let lastError: unknown = new Error("The group session could not be saved.");
  let lastHttpStatus: number | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          success: false,
          error: "Supabase is not configured.",
        };
      }
      const { error, status } = await client
        .from("group_sessions")
        .insert(session);
      if (!error || isDuplicateKeyError(error)) {
        return { success: true };
      }
      if (isRejectedRowError(error)) {
        return {
          success: false,
          rejected: true,
          error: groupErrorMessage(error),
        };
      }
      lastError = error;
      lastHttpStatus = status;
      if (attempt === 0 && shouldRetryGroupSessionError(error, status)) continue;
      break;
    } catch (error: unknown) {
      lastError = error;
      lastHttpStatus = getHttpStatus(error);
      if (attempt === 0 && shouldRetryGroupSessionError(error)) continue;
      break;
    }
  }
  return {
    success: false,
    permissionDenied: isPermissionDenied(lastError, lastHttpStatus),
    error: groupErrorMessage(lastError),
  };
}
