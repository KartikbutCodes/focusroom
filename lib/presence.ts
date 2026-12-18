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
  breakDurationMs?: number;
  completedFocusCount?: number;
  presetLabel: string;
  timeBase?: "server";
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
  onClockOffset: (offsetMs: number | null, error?: string) => void;
  onConnection: (
    status: GroupPresenceConnection,
    error?: string,
  ) => void;
}

export async function estimateServerClockOffset(): Promise<number> {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase is not configured.");

  let bestSample: { latencyMs: number; offsetMs: number } | null = null;
  for (let sample = 0; sample < 5; sample += 1) {
    const requestStartedAt = Date.now();
    const startedAt = performance.now();
    const { data, error } = await client.rpc("server_now");
    const completedAt = performance.now();
    const localFinishedAt = Date.now();
    if (error) throw error;

    const serverTimeMs =
      typeof data === "string" ? Date.parse(data) : Number.NaN;
    if (!Number.isFinite(serverTimeMs)) {
      throw new Error("The server clock returned an invalid timestamp.");
    }

    const latencyMs = completedAt - startedAt;
    if (latencyMs > 2000) continue;
    const localMidpoint = requestStartedAt + (localFinishedAt - requestStartedAt) / 2;
    const offsetMs = serverTimeMs - localMidpoint;
    if (!bestSample || latencyMs < bestSample.latencyMs) {
      bestSample = { latencyMs, offsetMs };
    }
  }

  if (!bestSample) {
    throw new Error(
      "Could not estimate the server clock (all samples took over 2s).",
    );
  }
  return bestSample.offsetMs;
}

function sanitizePresenceState(value: unknown): GroupPresenceState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const state = value as Record<string, unknown>;
  if (
    typeof state.userId !== "string" ||
    state.userId.length === 0 ||
    state.userId.length > 128 ||
    typeof state.nickname !== "string" ||
    state.nickname.length > 40 ||
    (state.status !== "focusing" &&
      state.status !== "break" &&
      state.status !== "idle") ||
    (state.phaseStartedAt !== null &&
      (typeof state.phaseStartedAt !== "number" ||
        !Number.isFinite(state.phaseStartedAt))) ||
    typeof state.phaseDurationMs !== "number" ||
    !Number.isFinite(state.phaseDurationMs) ||
    state.phaseDurationMs < 0 ||
    typeof state.presetLabel !== "string" ||
    state.presetLabel.length > 64 ||
    state.timeBase !== "server"
  ) {
    return null;
  }

  const clean: GroupPresenceState = {
    userId: state.userId,
    nickname: state.nickname.trim() || "Member",
    status: state.status,
    phaseStartedAt: state.phaseStartedAt,
    phaseDurationMs: state.phaseDurationMs,
    presetLabel: state.presetLabel,
    timeBase: "server",
  };

  if (
    typeof state.breakDurationMs === "number" &&
    Number.isFinite(state.breakDurationMs) &&
    state.breakDurationMs >= 0
  ) {
    clean.breakDurationMs = state.breakDurationMs;
  }
  if (
    typeof state.completedFocusCount === "number" &&
    Number.isFinite(state.completedFocusCount) &&
    state.completedFocusCount >= 0
  ) {
    clean.completedFocusCount = Math.floor(state.completedFocusCount);
  }
  if (
    typeof state.subjectName === "string" &&
    state.subjectName.trim().length > 0 &&
    state.subjectName.length <= 80
  ) {
    clean.subjectName = state.subjectName.trim();
  }

  return clean;
}

function isRateLimitError(error: unknown): boolean {
  const record =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : null;
  const status =
    typeof record?.status === "number" ? record.status : null;
  if (status === 429) return true;
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === "string"
        ? error.toLowerCase()
        : "";
  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("too many requests")
  );
}

function isUnauthorizedError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === "string"
        ? error.toLowerCase()
        : "";
  return (
    message.includes("unauthorized") ||
    message.includes("not authorized") ||
    message.includes("forbidden") ||
    message.includes("permission") ||
    message.includes("401") ||
    message.includes("403") ||
    message.includes("jwt")
  );
}

function formatSubscribeError(
  status: REALTIME_SUBSCRIBE_STATES,
  error?: Error,
): string {
  if (isRateLimitError(error)) {
    return "Too many live presence requests right now. Wait a moment and reload to try again.";
  }
  if (isUnauthorizedError(error)) {
    return "You don't have permission for live presence in this group, or you were removed.";
  }
  if (status === "TIMED_OUT") {
    return "Live presence connection timed out. Retrying…";
  }
  if (status === "CHANNEL_ERROR") {
    return "Live presence couldn't connect. Retrying…";
  }
  return "Live presence disconnected. Retrying…";
}

export function connectGroupPresence(
  groupId: string,
  userId: string,
  callbacks: GroupPresenceCallbacks,
): {
  track: (state: GroupPresenceState) => void;
  close: () => void;
} | null {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;
  const client = supabase;

  let active = true;
  let subscribed = false;
  let channel: RealtimeChannel | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryAttempt = 0;
  let currentState: GroupPresenceState | null = null;
  let trackedSignature: string | null = null;
  let clockOffsetMs: number | null = null;
  let offsetRefreshInFlight = false;
  let hiddenAt: number | null =
    typeof document !== "undefined" && document.visibilityState === "hidden"
      ? Date.now()
      : null;

  function clearRetryTimer() {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  function teardownChannel() {
    subscribed = false;
    if (channel) {
      const oldChannel = channel;
      channel = null;
      void client.removeChannel(oldChannel);
    }
  }

  function reportPresence(activeChannel: RealtimeChannel) {
    const mapped: Record<string, GroupPresenceState> = {};
    const state = activeChannel.presenceState<Record<string, unknown>>();
    for (const presences of Object.values(state)) {
      for (const presence of presences) {
        const clean = sanitizePresenceState(presence);
        if (clean) {
          mapped[clean.userId] = clean;
        }
      }
    }
    callbacks.onSync(mapped);
  }

  function trackCurrent(force = false) {
    if (!active || !subscribed || !currentState || !channel) return;
    const activeChannel = channel;
    const serverState: GroupPresenceState = {
      ...currentState,
      phaseStartedAt:
        currentState.phaseStartedAt === null || clockOffsetMs === null
          ? null
          : currentState.phaseStartedAt + clockOffsetMs,
      timeBase: "server",
    };
    const signature = JSON.stringify(serverState);
    if (!force && signature === trackedSignature) return;
    trackedSignature = signature;
    void activeChannel.track(serverState).then((result) => {
      if (!active || channel !== activeChannel || result === "ok") return;
      callbacks.onConnection(
        "reconnecting",
        "Live presence could not update. Reconnecting…",
      );
    }).catch((error: unknown) => {
      if (!active || channel !== activeChannel) return;
      callbacks.onConnection(
        "reconnecting",
        error instanceof Error ? error.message : "Live presence could not update.",
      );
    });
  }

  function refreshClockOffset(expectedChannel: RealtimeChannel | null) {
    if (!active || offsetRefreshInFlight) return;
    offsetRefreshInFlight = true;
    const hadOffset = clockOffsetMs !== null;
    void estimateServerClockOffset()
      .then((offsetMs) => {
        if (!active || (expectedChannel && channel !== expectedChannel)) return;
        clockOffsetMs = offsetMs;
        callbacks.onClockOffset(offsetMs);
        // Only send a presence update if we previously lacked an offset for an active phase.
        if (!hadOffset && currentState?.phaseStartedAt !== null) {
          trackCurrent(true);
        }
      })
      .catch((clockError: unknown) => {
        if (!active || (expectedChannel && channel !== expectedChannel)) return;
        if (!hadOffset) {
          clockOffsetMs = null;
        }
        callbacks.onClockOffset(
          hadOffset ? clockOffsetMs : null,
          clockError instanceof Error
            ? `Session sync unavailable: ${clockError.message}`
            : "Session sync unavailable. Check your connection and try again.",
        );
      })
      .finally(() => {
        offsetRefreshInFlight = false;
      });
  }

  function scheduleRetry(notice: string) {
    if (!active || retryTimer !== null) return;
    const delayMs = Math.min(30_000, 1000 * 2 ** retryAttempt);
    retryAttempt += 1;
    callbacks.onConnection("reconnecting", notice);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!active) return;
      void connect();
    }, delayMs);
  }

  async function connect() {
    if (!active) return;
    clearRetryTimer();
    teardownChannel();

    try {
      await client.realtime.setAuth();
    } catch (error: unknown) {
      if (!active) return;
      if (isRateLimitError(error)) {
        clearRetryTimer();
        callbacks.onConnection(
          "offline",
          "Too many live presence requests right now. Wait a moment and reload to try again.",
        );
        return;
      }
      if (isUnauthorizedError(error)) {
        clearRetryTimer();
        callbacks.onConnection(
          "offline",
          "You don't have permission for live presence in this group, or you were removed.",
        );
        return;
      }
      scheduleRetry("Couldn't authenticate live presence. Retrying…");
      return;
    }

    if (!active) return;

    const topic = `group:${groupId}`;
    for (const existing of client.getChannels()) {
      if (existing.topic === topic || existing.topic === `realtime:${topic}`) {
        void client.removeChannel(existing);
      }
    }

    const nextChannel: RealtimeChannel = client.channel(topic, {
      config: { private: true, presence: { key: userId } },
    });
    channel = nextChannel;

    nextChannel.on("presence", { event: "sync" }, () => {
      if (!active || channel !== nextChannel) return;
      reportPresence(nextChannel);
    });
    nextChannel.on(
      "presence",
      { event: "leave" },
      ({ leftPresences, currentPresences }) => {
        if (!active || channel !== nextChannel) return;
        const stillPresent = new Set<string>();
        for (const presence of currentPresences) {
          const clean = sanitizePresenceState(presence);
          if (clean) stillPresent.add(clean.userId);
        }
        const leftUserIds = new Set<string>();
        for (const presence of leftPresences) {
          const clean = sanitizePresenceState(presence);
          if (clean && !stillPresent.has(clean.userId)) {
            leftUserIds.add(clean.userId);
          }
        }
        if (leftUserIds.size > 0) callbacks.onLeave([...leftUserIds]);
      },
    );
    nextChannel.subscribe((status: REALTIME_SUBSCRIBE_STATES, error?: Error) => {
      if (!active || channel !== nextChannel) return;
      if (status === "SUBSCRIBED") {
        subscribed = true;
        retryAttempt = 0;
        clearRetryTimer();
        callbacks.onConnection("connected");
        trackCurrent(true);
        reportPresence(nextChannel);
        refreshClockOffset(nextChannel);
        return;
      }
      subscribed = false;
      if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT" ||
        status === "CLOSED"
      ) {
        const notice = formatSubscribeError(status, error);
        teardownChannel();
        if (isRateLimitError(error) || isUnauthorizedError(error)) {
          clearRetryTimer();
          callbacks.onConnection("offline", notice);
          return;
        }
        scheduleRetry(notice);
      }
    });
  }

  void connect();

  const clockInterval = setInterval(() => {
    if (!active || !subscribed || !channel) return;
    refreshClockOffset(channel);
  }, 10 * 60_000);

  function handleOnline() {
    if (!active) return;
    if (subscribed && channel) {
      refreshClockOffset(channel);
      return;
    }
    retryAttempt = 0;
    void connect();
  }

  function handleVisibilityChange() {
    if (!active) return;
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
      return;
    }
    if (document.visibilityState === "visible") {
      const hiddenDurationMs = hiddenAt !== null ? Date.now() - hiddenAt : 0;
      hiddenAt = null;
      if (subscribed && channel) {
        if (hiddenDurationMs > 60_000) {
          refreshClockOffset(channel);
        }
        return;
      }
      retryAttempt = 0;
      void connect();
    }
  }

  window.addEventListener("online", handleOnline);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  return {
    track(state) {
      currentState = state;
      trackCurrent();
    },
    close() {
      active = false;
      clearInterval(clockInterval);
      clearRetryTimer();
      teardownChannel();
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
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
