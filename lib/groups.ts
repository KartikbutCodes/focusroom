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
  group_id: string;
  user_id: string;
  started_at: string;
  focused_ms: number;
  completed: boolean;
  distractions: number | null;
  away_ms: number | null;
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
  error?: string;
  metricsAvailable?: boolean;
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
  const details =
    typeof errorRecord?.details === "string" ? errorRecord.details : "";
  const hint = typeof errorRecord?.hint === "string" ? errorRecord.hint : "";
  const code = typeof errorRecord?.code === "string" ? errorRecord.code : "";
  const description = [message, details, hint && `Hint: ${hint}`]
    .filter(Boolean)
    .join(" ");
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
  if (description) return description;
  if (code) return `The group request failed (${code}).`;
  if (error !== null && error !== undefined && typeof error !== "object") {
    return String(error);
  }
  return "The group request failed. Please try again.";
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
    const group = Array.isArray(row.groups) ? row.groups[0] : row.groups;
    if (group && typeof group.id === "string" && !seen.has(group.id)) {
      seen.add(group.id);
      groups.push(group as StudyGroup);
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
  return (data as StudyGroup | null) ?? null;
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

  return (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    return {
      user_id: row.user_id,
      joined_at: row.joined_at,
      nickname:
        typeof profile?.nickname === "string" && profile.nickname.trim()
          ? profile.nickname
          : "Member",
    };
  });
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
      sessions.push(...(data ?? []).map((row) => {
        const rowWithMetrics =
          "distractions" in row && "away_ms" in row ? row : null;
        return {
          user_id: row.user_id,
          started_at: row.started_at,
          focused_ms: row.focused_ms,
          completed: row.completed,
          distractions:
            rowWithMetrics && typeof rowWithMetrics.distractions === "number"
              ? rowWithMetrics.distractions
              : null,
          away_ms:
            rowWithMetrics && typeof rowWithMetrics.away_ms === "number"
              ? rowWithMetrics.away_ms
              : null,
        };
      }));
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

export async function recordGroupSession(
  session: GroupSessionInsert,
): Promise<GroupSessionWriteResult> {
  let lastError: unknown = new Error("The group session could not be saved.");
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return {
          success: false,
          error: "Supabase is not configured.",
        };
      }
      const { error } = await client.from("group_sessions").insert(session);
      if (!error) return { success: true, metricsAvailable: true };
      if (isMissingDistractionMetricsColumn(error)) {
        const { error: legacyError } = await client
          .from("group_sessions")
          .insert({
            group_id: session.group_id,
            user_id: session.user_id,
            started_at: session.started_at,
            focused_ms: session.focused_ms,
            completed: session.completed,
          });
        if (!legacyError) {
          return { success: true, metricsAvailable: false };
        }
        lastError = legacyError;
        continue;
      }
      lastError = error;
    } catch (error: unknown) {
      lastError = error;
    }
  }
  return { success: false, error: groupErrorMessage(lastError) };
}
