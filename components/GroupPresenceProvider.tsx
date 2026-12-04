"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  connectGroupPresence,
  type GroupPresenceConnection,
  type GroupPresenceState,
} from "@/lib/presence";
import { getPhaseDurationMs, TIMER_PRESETS } from "@/lib/timer";
import {
  getActiveGroupSnapshot,
  getServerActiveGroupSnapshot,
  getServerShareSubjectWithGroupSnapshot,
  getServerSubjectsSnapshot,
  getServerTimerSnapshot,
  getShareSubjectWithGroupSnapshot,
  getSubjectsSnapshot,
  getTimerSnapshot,
  subscribeActiveGroup,
  subscribeShareSubjectWithGroup,
  subscribeSubjects,
  subscribeTimer,
} from "@/lib/storage";

interface GroupPresenceContextValue {
  presenceByUserId: Record<string, GroupPresenceState>;
  lastSeenByUserId: Record<string, number>;
  connection: GroupPresenceConnection;
  presenceSynced: boolean;
  clockOffsetMs: number | null;
  error: string | null;
}

interface PresenceSnapshot {
  groupId: string | null;
  userId: string | null;
  members: Record<string, GroupPresenceState>;
  lastSeen: Record<string, number>;
  connection: GroupPresenceConnection;
  presenceSynced: boolean;
  clockOffsetMs: number | null;
  error: string | null;
}

const EMPTY_MEMBERS: Record<string, GroupPresenceState> = {};
const INITIAL_SNAPSHOT: PresenceSnapshot = {
  groupId: null,
  userId: null,
  members: EMPTY_MEMBERS,
  lastSeen: {},
  connection: "offline",
  presenceSynced: false,
  clockOffsetMs: null,
  error: null,
};

const GroupPresenceContext =
  createContext<GroupPresenceContextValue | null>(null);

export function GroupPresenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, configured } = useAuth();
  const activeGroupId = useSyncExternalStore(
    subscribeActiveGroup,
    getActiveGroupSnapshot,
    getServerActiveGroupSnapshot,
  );
  const timer = useSyncExternalStore(
    subscribeTimer,
    getTimerSnapshot,
    getServerTimerSnapshot,
  );
  const subjects = useSyncExternalStore(
    subscribeSubjects,
    getSubjectsSnapshot,
    getServerSubjectsSnapshot,
  );
  const shareSubject = useSyncExternalStore(
    subscribeShareSubjectWithGroup,
    getShareSubjectWithGroupSnapshot,
    getServerShareSubjectWithGroupSnapshot,
  );
  const [snapshot, setSnapshot] =
    useState<PresenceSnapshot>(INITIAL_SNAPSHOT);
  const connectionRef = useRef<ReturnType<typeof connectGroupPresence>>(null);
  const activeSnapshot =
    snapshot.groupId === activeGroupId && snapshot.userId === user?.id
      ? snapshot
      : INITIAL_SNAPSHOT;

  const subject = subjects.find(
    (item) => item.id === timer.activeSubjectId,
  );
  const presenceState = useMemo<GroupPresenceState | null>(() => {
    if (!user || !activeGroupId || !configured) return null;
    const status =
      timer.status === "running"
        ? timer.phase === "focus"
          ? "focusing"
          : "break"
        : "idle";
    return {
      userId: user.id,
      nickname: user.nickname.trim() || "Member",
      status,
      phaseStartedAt:
        timer.status === "running" ? timer.startedAt : null,
      phaseDurationMs: timer.durationMs,
      breakDurationMs: getPhaseDurationMs(
        timer.presetId,
        timer.customDurations,
        "break",
      ),
      completedFocusCount: timer.completedFocusCount,
      presetLabel: TIMER_PRESETS[timer.presetId].label,
      ...(shareSubject && status === "focusing" && subject
        ? { subjectName: subject.name }
        : {}),
    };
  }, [
    user,
    activeGroupId,
    configured,
    timer.status,
    timer.phase,
    timer.startedAt,
    timer.durationMs,
    timer.presetId,
    timer.customDurations,
    timer.completedFocusCount,
    shareSubject,
    subject,
  ]);

  useEffect(() => {
    const userId = user?.id;
    const groupId = activeGroupId;
    if (!groupId || !userId || !configured) return;

    const connectionHandle = connectGroupPresence(
      groupId,
      userId,
      {
        onSync: (members) => {
          setSnapshot((previous) => ({
            groupId,
            userId,
            members,
            lastSeen:
              previous.groupId === groupId ? previous.lastSeen : {},
            connection:
              previous.groupId === groupId
                ? previous.connection
                : "connecting",
            presenceSynced: true,
            clockOffsetMs:
              previous.groupId === groupId
                ? previous.clockOffsetMs
                : null,
            error: previous.groupId === groupId ? previous.error : null,
          }));
        },
        onLeave: (userIds) => {
          const seenAt = Date.now();
          setSnapshot((previous) => {
            const lastSeen =
              previous.groupId === groupId ? previous.lastSeen : {};
            const next = { ...lastSeen };
            for (const id of userIds) next[id] = seenAt;
            return {
              groupId,
              userId,
              members:
                previous.groupId === groupId ? previous.members : {},
              lastSeen: next,
              connection:
                previous.groupId === groupId
                  ? previous.connection
                  : "connecting",
              presenceSynced:
                previous.groupId === groupId ? previous.presenceSynced : false,
              clockOffsetMs:
                previous.groupId === groupId
                  ? previous.clockOffsetMs
                  : null,
              error: previous.groupId === groupId ? previous.error : null,
            };
          });
        },
        onClockOffset: (clockOffsetMs, clockError) => {
          setSnapshot((previous) => ({
            groupId,
            userId,
            members:
              previous.groupId === groupId ? previous.members : {},
            lastSeen:
              previous.groupId === groupId ? previous.lastSeen : {},
            connection:
              previous.groupId === groupId
                ? previous.connection
                : "connecting",
            presenceSynced:
              previous.groupId === groupId ? previous.presenceSynced : false,
            clockOffsetMs,
            error: clockError ?? null,
          }));
        },
        onConnection: (nextConnection, nextError) => {
          setSnapshot((previous) => ({
            groupId,
            userId,
            members:
              previous.groupId === groupId ? previous.members : {},
            lastSeen:
              previous.groupId === groupId ? previous.lastSeen : {},
            connection: nextConnection,
            presenceSynced:
              nextConnection === "connected" && previous.groupId === groupId
                ? previous.presenceSynced
                : false,
            clockOffsetMs:
              previous.groupId === groupId
                ? previous.clockOffsetMs
                : null,
            error:
              nextConnection === "connected"
                ? (nextError ?? null)
                : (nextError ??
                  (previous.groupId === groupId ? previous.error : null)),
          }));
        },
      },
    );
    connectionRef.current = connectionHandle;

    return () => {
      connectionHandle?.close();
      if (connectionRef.current === connectionHandle) {
        connectionRef.current = null;
      }
    };
  }, [activeGroupId, user?.id, configured]);

  useEffect(() => {
    if (presenceState) connectionRef.current?.track(presenceState);
  }, [presenceState]);

  const connection: GroupPresenceConnection =
    activeGroupId && user && configured
      ? activeSnapshot.connection === "offline"
        ? "connecting"
        : activeSnapshot.connection
      : "offline";

  const value = useMemo<GroupPresenceContextValue>(
    () => ({
      presenceByUserId: activeSnapshot.members,
      lastSeenByUserId: activeSnapshot.lastSeen,
      clockOffsetMs: activeSnapshot.clockOffsetMs,
      connection,
      presenceSynced: activeSnapshot.presenceSynced,
      error: activeSnapshot.error,
    }),
    [activeSnapshot, connection],
  );

  return (
    <GroupPresenceContext.Provider value={value}>
      {children}
    </GroupPresenceContext.Provider>
  );
}

export function useGroupPresence(): GroupPresenceContextValue {
  const context = useContext(GroupPresenceContext);
  if (!context) {
    throw new Error(
      "useGroupPresence must be used within GroupPresenceProvider.",
    );
  }
  return context;
}
