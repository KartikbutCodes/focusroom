"use client";

import type {
  REALTIME_SUBSCRIBE_STATES,
  RealtimeChannel,
} from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export type GroupPresenceStatus = "focusing" | "break" | "idle";

export interface GroupPresenceState {
  userId: string;
  nickname: string;
  status: GroupPresenceStatus;
  phaseStartedAt: number | null;
  phaseDurationMs: number;
  presetLabel: string;
  subjectName?: string;
}

export type GroupPresenceConnection =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline";

export interface GroupPresenceCallbacks {
  onSync: (presence: Record<string, GroupPresenceState>) => void;
  onLeave: (userIds: string[]) => void;
  onConnection: (
    status: GroupPresenceConnection,
    error?: string,
  ) => void;
}

function isPresenceState(value: unknown): value is GroupPresenceState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GroupPresenceState>;
  return (
    typeof state.userId === "string" &&
    typeof state.nickname === "string" &&
    (state.status === "focusing" ||
      state.status === "break" ||
      state.status === "idle") &&
    (state.phaseStartedAt === null ||
      typeof state.phaseStartedAt === "number") &&
    typeof state.phaseDurationMs === "number" &&
    typeof state.presetLabel === "string"
  );
}

export function connectGroupPresence(
  groupId: string,
  userId: string,
  callbacks: GroupPresenceCallbacks,
): {
  track: (state: GroupPresenceState) => void;
  close: () => void;
} | null {
  const client = getSupabaseBrowserClient();
  if (!client) return null;

  let active = true;
  let subscribed = false;
  let currentState: GroupPresenceState | null = null;
  let trackedSignature: string | null = null;
  const channel: RealtimeChannel = client.channel(`group:${groupId}`, {
    config: { presence: { key: userId } },
  });

  function reportPresence() {
    const mapped: Record<string, GroupPresenceState> = {};
    const state = channel.presenceState<Record<string, unknown>>();
    for (const presences of Object.values(state)) {
      for (const presence of presences) {
        if (isPresenceState(presence)) {
          mapped[presence.userId] = presence;
        }
      }
    }
    callbacks.onSync(mapped);
  }

  function trackCurrent(force = false) {
    if (!active || !subscribed || !currentState) return;
    const signature = JSON.stringify(currentState);
    if (!force && signature === trackedSignature) return;
    trackedSignature = signature;
    void channel.track(currentState).then((result) => {
      if (!active || result === "ok") return;
      callbacks.onConnection(
        "reconnecting",
        "Live presence could not update. Reconnecting…",
      );
    }).catch((error: unknown) => {
      if (!active) return;
      callbacks.onConnection(
        "reconnecting",
        error instanceof Error ? error.message : "Live presence could not update.",
      );
    });
  }

  channel.on("presence", { event: "sync" }, reportPresence);
  channel.on("presence", { event: "leave" }, ({ leftPresences, currentPresences }) => {
    const stillPresent = new Set(
      currentPresences
        .filter(isPresenceState)
        .map((presence) => presence.userId),
    );
    const leftUserIds = new Set<string>();
    for (const presence of leftPresences) {
      if (isPresenceState(presence) && !stillPresent.has(presence.userId)) {
        leftUserIds.add(presence.userId);
      }
    }
    if (leftUserIds.size > 0) callbacks.onLeave([...leftUserIds]);
  });
  channel.subscribe((status: REALTIME_SUBSCRIBE_STATES, error?: Error) => {
    if (!active) return;
    if (status === "SUBSCRIBED") {
      subscribed = true;
      callbacks.onConnection("connected");
      trackCurrent(true);
      reportPresence();
      return;
    }
    subscribed = false;
    callbacks.onConnection(
      status === "CLOSED" ? "offline" : "reconnecting",
      error?.message,
    );
  });

  function handleReconnect() {
    if (document.visibilityState === "visible") trackCurrent(true);
  }
  window.addEventListener("online", handleReconnect);
  document.addEventListener("visibilitychange", handleReconnect);

  return {
    track(state) {
      currentState = state;
      trackCurrent();
    },
    close() {
      active = false;
      subscribed = false;
      window.removeEventListener("online", handleReconnect);
      document.removeEventListener("visibilitychange", handleReconnect);
      void client.removeChannel(channel);
    },
  };
}

export function formatPhaseElapsed(
  phaseStartedAt: number,
  now: number,
): string {
  const elapsedSeconds = Math.max(0, Math.floor((now - phaseStartedAt) / 1000));
  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function formatLastSeen(lastSeenAt: number, now: number): string {
  const elapsedSeconds = Math.max(0, Math.floor((now - lastSeenAt) / 1000));
  if (elapsedSeconds < 60) return "just now";
  const minutes = Math.floor(elapsedSeconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
